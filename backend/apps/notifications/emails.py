"""Building announcement emails and sending them through Resend's batch endpoint.

Plain functions with no Inngest in them, so they can be read, tested and reused on their own.
functions.py decides what to do when they raise.
"""

import hashlib
import json
import logging

import requests
from django.conf import settings
from django.template.loader import render_to_string

from apps.announcements.models import EMAIL_PRIORITIES, Announcement
from apps.users.models import User, UserRoleAssignment, UserStatus

logger = logging.getLogger(__name__)

RESEND_BATCH_URL = "https://api.resend.com/emails/batch"

# Resend's cap on one batch request. settings.py checks ANNOUNCEMENT_EMAIL_BATCH_SIZE against it.
RESEND_MAX_BATCH_SIZE = 100

# Answers where sending the same request again cannot help: bad API key, invalid request,
# a sender domain that is not verified, and so on.
PERMANENT_STATUSES = frozenset({400, 401, 403, 404, 422})


class ResendRateLimited(Exception):
    """Resend answered 429. `retry_after` is how many seconds it asked us to wait."""

    def __init__(self, retry_after: float):
        super().__init__(f"Resend rate limit hit; retry in {retry_after:g}s")
        self.retry_after = retry_after


class ResendRejected(Exception):
    """Resend refused the whole request, and sending it again will not change that."""


def _subject(announcement: Announcement) -> str:
    return "Announcement: " + " ".join(announcement.title.split())


def _announcements_url(announcement_id: int) -> str:
    """Where the button leads: the announcements page of the app this person uses."""
    
    base = settings.FRONTEND_URL.rstrip("/")
    if not base:
        return ""
    
    return f"{base}/announcements/{announcement_id}"


def build_emails(pairs: list[tuple[int, int]]) -> tuple[list[dict], list[int], int]:
    """Turn (announcement_id, user_id) pairs into Resend email objects.

    Reads the announcement and the person fresh, so the email has the current text and
    nobody is emailed who has been deactivated or deleted since they were queued. A pair
    whose announcement is gone, or is no longer medium or high priority, is skipped.

    Returns (emails, user_id of each email in the same order, number skipped).
    """
    announcements = Announcement.objects.in_bulk({announcement_id for announcement_id, _ in pairs})
    user_ids = {user_id for _, user_id in pairs}
    users = {
        user.pk: user
        for user in User.objects.filter(pk__in=user_ids, status=UserStatus.ACTIVE).only("id", "email")
    }

    roles_by_user: dict[int, set] = {}
    for user_id, role in UserRoleAssignment.objects.filter(user_id__in=user_ids).values_list("user_id", "role"):
        roles_by_user.setdefault(user_id, set()).add(role)

    emails: list[dict] = []
    recipient_ids: list[int] = []
    skipped = 0

    for announcement_id, user_id in pairs:
        announcement = announcements.get(announcement_id)
        user = users.get(user_id)
        if announcement is None or announcement.priority not in EMAIL_PRIORITIES or user is None:
            skipped += 1
            continue

        context = {
            "announcement": announcement,
            "category": announcement.get_category_display(),
            "access_level": announcement.get_access_level_display(),
            "logo_url": settings.EMAIL_LOGO_URL,
            "announcement_url": _announcements_url(announcement_id),
        }
        emails.append(
            {
                "from": settings.DEFAULT_FROM_EMAIL,
                "to": [user.email],  # one address per email, so nobody sees anybody else's
                "subject": _subject(announcement),
                # Everything the reader sees is in this one template. No "text" part is sent.
                "html": render_to_string("notifications/email.html", context),
                # Different for every email. Without it Gmail files emails with the same
                # subject from the same sender into one conversation, shows only the newest
                # expanded and trims text that repeats between them.
                "headers": {"X-Entity-Ref-ID": f"announcement-{announcement_id}-user-{user_id}"},
            }
        )
        recipient_ids.append(user_id)

    return emails, recipient_ids, skipped


def idempotency_key(emails: list[dict], prefix: str = "announcement-email") -> str:
    """The same emails always give the same key, so a retry of a call whose answer we never
    saw is recognised by Resend (for 24 hours) and does not send them a second time.

    The key comes from the payload itself rather than from the recipient ids, so a payload
    that changed between two attempts (say the announcement was edited) never reuses a key
    for different content, which Resend would refuse for good.
    """
    digest = hashlib.sha256(json.dumps(emails, sort_keys=True).encode("utf-8")).hexdigest()
    return f"{prefix}-{digest}"


def _retry_after_seconds(response: requests.Response) -> float:
    try:
        seconds = float(response.headers.get("retry-after", ""))
    except ValueError:
        seconds = 1.0
    return min(max(seconds, 1.0), 60.0)


def send_batch(emails: list[dict], *, idempotency_key: str) -> list[dict]:
    """One call to Resend's batch endpoint. Returns Resend's per-email errors, if any.

    Sent in "permissive" mode: an address Resend rejects is reported in the answer and
    the rest are still sent. In the default strict mode one bad address would reject the
    whole batch of up to 100.

    Raises ResendRateLimited (429) and ResendRejected (the request itself is wrong). Anything
    else that goes wrong (network failure, 5xx, ...) is raised as-is, for the caller to retry.
    """
    if not 1 <= len(emails) <= RESEND_MAX_BATCH_SIZE:
        raise ValueError(f"A Resend batch holds 1 to {RESEND_MAX_BATCH_SIZE} emails, got {len(emails)}.")

    response = requests.post(
        RESEND_BATCH_URL,
        json=emails,
        headers={
            "Authorization": f"Bearer {settings.ANYMAIL['RESEND_API_KEY']}",
            "Idempotency-Key": idempotency_key,
            "x-batch-validation": "permissive",
        },
        timeout=settings.RESEND_TIMEOUT_SECONDS,
    )

    if response.status_code == 429:
        raise ResendRateLimited(_retry_after_seconds(response))
    if response.status_code in PERMANENT_STATUSES:
        raise ResendRejected(f"Resend rejected the batch ({response.status_code}): {response.text[:300]}")
    response.raise_for_status()

    return response.json().get("errors") or []


def deliver_announcement_emails(pairs) -> dict:
    """Email each (announcement_id, user_id) pair in a single Resend call.

    Returns counts: {"sent": int, "rejected": int, "skipped": int}.
    """
    pairs = sorted({(int(announcement_id), int(user_id)) for announcement_id, user_id in pairs})
    emails, recipient_ids, skipped = build_emails(pairs)
    if not emails:
        return {"sent": 0, "rejected": 0, "skipped": skipped}

    errors = send_batch(emails, idempotency_key=idempotency_key(emails))

    for error in errors:
        index = error.get("index")
        user_id = recipient_ids[index] if isinstance(index, int) and 0 <= index < len(recipient_ids) else None
        logger.warning("announcement_email_rejected user_id=%s reason=%s", user_id, error.get("message"))

    return {"sent": len(emails) - len(errors), "rejected": len(errors), "skipped": skipped}

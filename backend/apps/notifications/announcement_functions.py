"""Inngest functions that email an announcement to everyone who can read it.

fan_out_announcement_email    Runs once per announcement. Fetches the recipients one page at a
                              time and queues one event per recipient. It sends no email itself.
send_announcement_email_batch Receives those events in batches and makes one Resend call per batch.

Resend allows 2 requests per second and 100 emails per request. The worker stays inside that
with three settings that work together:

    batch_events  groups queued events into one run, so a run is one Resend request
    throttle      starts at most RESEND_REQUESTS_PER_SECOND runs per second, and queues the rest
                  (it must be throttle: Inngest's rate_limit discards events, and cannot be
                  combined with batching)
    concurrency   one run executes at a time, so two requests are never in flight together

If Resend answers 429 anyway, the step is retried after the wait Resend asks for.
"""

import datetime

import inngest
from django.conf import settings

from apps.announcements.models import EMAIL_PRIORITIES, Announcement
from apps.announcements.selectors import list_recipient_ids

from .client import inngest_client
from .emails import ResendRateLimited, ResendRejected, deliver_announcement_emails
from .events import ANNOUNCEMENT_EMAIL_QUEUED, ANNOUNCEMENT_EMAIL_REQUESTED


# --------------------------------------------------------------------- fan-out


def _load_announcement(announcement_id: int) -> dict | None:
    # Only plain strings come back: a step's result is stored by Inngest as JSON.
    return Announcement.objects.filter(pk=announcement_id).values("access_level", "priority").first()


def _fetch_recipient_page(access_level: str, after_id: int, page_size: int) -> list[int]:
    return list_recipient_ids(access_level, after_id=after_id, limit=page_size)


@inngest_client.create_function(
    fn_id="announcement-email-fan-out",
    name="Announcement email: fan out to recipients",
    trigger=inngest.TriggerEvent(event=ANNOUNCEMENT_EMAIL_REQUESTED),
)
def fan_out_announcement_email(ctx: inngest.ContextSync) -> dict:
    announcement_id = ctx.event.data["announcement_id"]
    page_size = settings.ANNOUNCEMENT_EMAIL_PAGE_SIZE

    announcement = ctx.step.run("load-announcement", _load_announcement, announcement_id)
    if announcement is None or announcement["priority"] not in EMAIL_PRIORITIES:
        # Deleted, or changed to low priority, since the event was sent.
        ctx.logger.info("announcement_email_skipped announcement_id=%s", announcement_id)
        return {"queued": 0, "pages": 0}

    queued = 0
    after_id = 0
    page = 1
    while True:
        # One step per page: if a later page fails, Inngest retries that page only, and the
        # pages already queued are not fetched or sent again.
        user_ids = ctx.step.run(
            f"fetch-recipients-{page}",
            _fetch_recipient_page,
            announcement["access_level"],
            after_id,
            page_size,
        )
        if not user_ids:
            break

        ctx.step.send_event(
            f"queue-emails-{page}",
            [
                inngest.Event(
                    name=ANNOUNCEMENT_EMAIL_QUEUED,
                    # A repeated send of the same pair is ignored by Inngest (for 24 hours),
                    # so a re-run of this function cannot email anybody twice.
                    id=f"announcement-{announcement_id}-email-user-{user_id}",
                    data={"announcement_id": announcement_id, "user_id": user_id},
                )
                for user_id in user_ids
            ],
        )

        queued += len(user_ids)
        after_id = user_ids[-1]
        if len(user_ids) < page_size:
            break
        page += 1

    ctx.logger.info(
        "announcement_email_fanned_out announcement_id=%s queued=%s pages=%s",
        announcement_id,
        queued,
        page,
    )
    return {"queued": queued, "pages": page}


# ---------------------------------------------------------------------- worker


def _send_batch(pairs: list[tuple[int, int]]) -> dict:
    """The body of the worker's one step: translates Resend's answers into retry decisions."""
    try:
        return deliver_announcement_emails(pairs)
    except ResendRateLimited as exc:
        raise inngest.RetryAfterError(
            "Resend rate limit hit", datetime.timedelta(seconds=exc.retry_after)
        ) from exc
    except ResendRejected as exc:
        raise inngest.NonRetriableError(str(exc)) from exc


@inngest_client.create_function(
    fn_id="announcement-email-worker",
    name="Announcement email: send a batch through Resend",
    trigger=inngest.TriggerEvent(event=ANNOUNCEMENT_EMAIL_QUEUED),
    batch_events=inngest.Batch(
        max_size=settings.ANNOUNCEMENT_EMAIL_BATCH_SIZE,
        timeout=datetime.timedelta(seconds=settings.ANNOUNCEMENT_EMAIL_BATCH_TIMEOUT_SECONDS),
    ),
    throttle=inngest.Throttle(
        limit=settings.RESEND_REQUESTS_PER_SECOND,
        period=datetime.timedelta(seconds=1),
        burst=0,
    ),
    concurrency=[inngest.Concurrency(limit=1)],
)
def send_announcement_email_batch(ctx: inngest.ContextSync) -> dict:
    pairs = [(event.data["announcement_id"], event.data["user_id"]) for event in ctx.events]

    result = ctx.step.run("send-batch", _send_batch, pairs)

    ctx.logger.info("announcement_email_batch_sent events=%s result=%s", len(pairs), result)
    return result


# What config/urls.py registers with Inngest.
FUNCTIONS = [fan_out_announcement_email, send_announcement_email_batch]

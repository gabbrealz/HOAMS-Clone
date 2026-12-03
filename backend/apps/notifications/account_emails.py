"""Building the account emails and sending them to one person through Resend.

    send_staff_account_email           a new administrative staff account's generated password
    send_registration_reference_email  the reference number of a completed registration
    send_registration_decision_email   a resident registration's approval or rejection

Plain functions with no Inngest in them, like emails.py, which they borrow the Resend call from.
Each sends one email and returns nothing. It raises when the email did not go out:
ResendRateLimited (429, retry after `retry_after` seconds), ResendRejected (Resend refused it,
for example an invalid address, and sending again will not help), and any network or 5xx
error as-is, for the caller to retry.

A retry is safe: the same email gives Resend the same idempotency key, so within 24 hours it
is not sent twice. For the same reason, deliberately sending an identical email again within
that time (say a "resend my reference number" button) is ignored by Resend.
"""

import hashlib
import logging

from django.conf import settings
from django.template.loader import render_to_string

from .emails import ResendRejected, idempotency_key, send_batch

logger = logging.getLogger(__name__)


def _landing_url() -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    return f"{base}/" if base else ""


def send_templated_email(
    kind: str,
    to_email: str,
    subject: str,
    context: dict,
    template: str = "notifications/account_email.html",
) -> None:
    html = render_to_string(
        template,
        {**context, "logo_url": settings.EMAIL_LOGO_URL, "landing_url": _landing_url()},
    )
    ref = hashlib.sha256(f"{to_email}\n{html}".encode("utf-8")).hexdigest()[:16]
    email = {
        "from": settings.DEFAULT_FROM_EMAIL,
        "to": [to_email],
        "subject": subject,
        "html": html,
        # Keeps Gmail from folding emails with the same subject into one conversation.
        "headers": {"X-Entity-Ref-ID": f"{kind}-{ref}"},
    }

    # A batch of one: in permissive mode a rejected address comes back as an error, not a raise.
    errors = send_batch([email], idempotency_key=idempotency_key([email], prefix=f"{kind}-email"))
    if errors:
        raise ResendRejected(f"Resend rejected the {kind} email: {errors[0].get('message')}")

    # Not the address or the content: an email can hold a password or a reference number.
    logger.info("email_sent kind=%s", kind)


def send_staff_account_email(to_email: str, password: str) -> None:
    heading = "Your administrative staff account has been created"
    send_templated_email(
        "staff-account",
        to_email,
        heading,
        {
            "heading": heading,
            "subheading": "Use this password to login to your account.",
            "body": password,
            "monospace": True,
        },
    )


def send_registration_reference_email(to_email: str, reference_number: str) -> None:
    heading = "MVA Registration Reference Number"
    send_templated_email(
        "registration-reference",
        to_email,
        heading,
        {
            "heading": heading,
            "subheading": "Use this to track your reference number",
            "body": reference_number,
            "monospace": True,
        },
    )


def send_registration_decision_email(
    to_email: str, *, approved: bool, rejection_reason: str = ""
) -> None:
    if not approved and not rejection_reason.strip():
        raise ValueError("A rejection email needs the rejection reason.")

    heading = f"Registration {'Approved' if approved else 'Rejected'}"
    send_templated_email(
        "registration-decision",
        to_email,
        heading,
        {
            "heading": heading,
            "subheading": "Your registration has been approved." if approved else "Reason for rejection",
            "body": "You may now login to the MVA-HOAMS website" if approved else rejection_reason.strip(),
            "monospace": False,
        },
    )

"""Event names, and the code that sends the trigger event.

How an announcement email goes out (the functions are in functions.py):

    create_announcement
      -> ANNOUNCEMENT_EMAIL_REQUESTED          one event per announcement
      -> fan-out function                      pages through the recipients and sends
      -> ANNOUNCEMENT_EMAIL_QUEUED             one event per recipient
      -> worker function                       batches those events, then one Resend call per batch

This module must not import functions.py: the announcements app imports it on every request.
"""

import logging

logger = logging.getLogger(__name__)

# data: {"announcement_id": int}
ANNOUNCEMENT_EMAIL_REQUESTED = "announcements/email.requested"

# data: {"announcement_id": int, "user_id": int}
ANNOUNCEMENT_EMAIL_QUEUED = "announcements/email.queued"


def request_announcement_email(announcement_id: int) -> bool:
    """Send the one event that starts emailing an announcement. Returns whether it was sent.

    Never raises. An unreachable Inngest must not turn an announcement that is already
    published into an error, so a failure is logged and the announcement stays as it is.
    """
    # Imported here so nothing from Inngest is loaded while the feature is switched off.
    from django.conf import settings

    if not settings.EMAILS_ENABLED:
        return False

    import inngest

    from .client import inngest_client

    try:
        inngest_client.send_sync(
            inngest.Event(
                name=ANNOUNCEMENT_EMAIL_REQUESTED,
                # A repeated send of the same announcement is ignored by Inngest.
                id=f"announcement-{announcement_id}-email-requested",
                data={"announcement_id": announcement_id},
            )
        )
    except Exception:
        logger.exception(
            "announcement_email_not_requested announcement_id=%s", announcement_id
        )
        return False

    logger.info("announcement_email_requested announcement_id=%s", announcement_id)
    return True


# ----------------------------------------------------------------- account emails
#
# One event per email, handled by one function each (account_functions.py):
#
#     request_staff_account_email           -> STAFF_ACCOUNT_EMAIL_REQUESTED
#     request_registration_reference_email  -> REGISTRATION_REFERENCE_EMAIL_REQUESTED
#     request_registration_decision_email   -> REGISTRATION_DECISION_EMAIL_REQUESTED

# data: {"user_id": int, "email": str, "password": str}  (password is encrypted, see crypto.py)
STAFF_ACCOUNT_EMAIL_REQUESTED = "accounts/staff-email.requested"

# data: {"registration_id": int, "email": str, "reference_number": str}
REGISTRATION_REFERENCE_EMAIL_REQUESTED = "registrations/reference-email.requested"

# data: {"registration_id": int, "email": str, "approved": bool, "rejection_reason": str}
REGISTRATION_DECISION_EMAIL_REQUESTED = "registrations/decision-email.requested"


def _send_email_event(name: str, event_id: str, data: dict) -> bool:
    """Never raises, like request_announcement_email: an unreachable Inngest must not turn a
    finished sign-up, approval or ticket update into an error. Never logs `data`, which can hold
    an email address and, for staff accounts, a password.
    """
    from django.conf import settings

    if not settings.EMAILS_ENABLED:
        return False

    import inngest

    from .client import inngest_client

    try:
        # A repeated send of the same id is ignored by Inngest (for 24 hours).
        inngest_client.send_sync(inngest.Event(name=name, id=event_id, data=data))
    except Exception:
        logger.exception("email_not_requested event=%s id=%s", name, event_id)
        return False

    logger.info("email_requested event=%s id=%s", name, event_id)
    return True


def request_staff_account_email(user_id: int, email: str, password: str) -> bool:
    """Email a new administrative staff account its generated password. Returns whether the
    request was sent; when it was not, nobody has been told the password."""
    from .crypto import encrypt

    return _send_email_event(
        STAFF_ACCOUNT_EMAIL_REQUESTED,
        f"staff-account-{user_id}-email-requested",
        {"user_id": user_id, "email": email, "password": encrypt(password)},
    )


def request_registration_reference_email(registration_id: int, email: str, reference_number: str) -> bool:
    return _send_email_event(
        REGISTRATION_REFERENCE_EMAIL_REQUESTED,
        f"registration-{registration_id}-reference-email-requested",
        {"registration_id": registration_id, "email": email, "reference_number": reference_number},
    )


def request_registration_decision_email(
    registration_id: int, email: str, *, approved: bool, rejection_reason: str = ""
) -> bool:
    outcome = "approved" if approved else "rejected"
    return _send_email_event(
        REGISTRATION_DECISION_EMAIL_REQUESTED,
        f"registration-{registration_id}-{outcome}-email-requested",
        {
            "registration_id": registration_id,
            "email": email,
            "approved": approved,
            "rejection_reason": rejection_reason,
        },
    )


# ------------------------------------------------------------------ ticket email

# data: {"update_id": int}  The timeline entry written when the ticket was resolved. The function
# reads the ticket, the resident and the remarks from the database, so the event holds no text.
TICKET_RESOLVED_EMAIL_REQUESTED = "tickets/resolved-email.requested"


def request_ticket_resolved_email(update_id: int) -> bool:
    """Tell the resident their ticket was resolved. Call it after the transaction commits."""
    return _send_email_event(
        TICKET_RESOLVED_EMAIL_REQUESTED,
        f"ticket-update-{update_id}-resolved-email-requested",
        {"update_id": update_id},
    )

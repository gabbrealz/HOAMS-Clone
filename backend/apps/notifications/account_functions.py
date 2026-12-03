"""Inngest functions that send the account emails (see account_emails.py).

Each runs once per event and sends one email in one step, so a retry repeats only the send. If
Resend answers 429 the step is retried after the wait it asks for; if it refuses the email for
good (an invalid address, say) the run fails without retrying.

Account emails are rare, so unlike the announcement emails they are not batched or throttled.
"""

import contextlib
import datetime

import inngest

from .account_emails import (
    send_registration_decision_email,
    send_registration_reference_email,
    send_staff_account_email,
)
from .client import inngest_client
from .crypto import decrypt
from .emails import ResendRateLimited, ResendRejected
from .events import (
    REGISTRATION_DECISION_EMAIL_REQUESTED,
    REGISTRATION_REFERENCE_EMAIL_REQUESTED,
    STAFF_ACCOUNT_EMAIL_REQUESTED,
)


@contextlib.contextmanager
def retry_rules():
    """Translates what the send raises into Inngest's retry decisions."""
    try:
        yield
    except ResendRateLimited as exc:
        raise inngest.RetryAfterError(
            "Resend rate limit hit", datetime.timedelta(seconds=exc.retry_after)
        ) from exc
    except (ResendRejected, ValueError) as exc:
        # ValueError: an event that can never be sent (unreadable password, rejection without a reason).
        raise inngest.NonRetriableError(str(exc)) from exc


def _send_staff_account(to_email: str, encrypted_password: str) -> None:
    # Decrypted here, not in the function body, so the plain password never leaves this step.
    with retry_rules():
        send_staff_account_email(to_email, decrypt(encrypted_password))


def _send_registration_reference(to_email: str, reference_number: str) -> None:
    with retry_rules():
        send_registration_reference_email(to_email, reference_number)


def _send_registration_decision(to_email: str, approved: bool, rejection_reason: str) -> None:
    with retry_rules():
        send_registration_decision_email(to_email, approved=approved, rejection_reason=rejection_reason)


@inngest_client.create_function(
    fn_id="staff-account-email",
    name="Account email: staff account password",
    trigger=inngest.TriggerEvent(event=STAFF_ACCOUNT_EMAIL_REQUESTED),
)
def email_staff_account(ctx: inngest.ContextSync) -> dict:
    data = ctx.event.data
    ctx.step.run("send-email", _send_staff_account, data["email"], data["password"])
    ctx.logger.info("staff_account_email_sent user_id=%s", data["user_id"])
    return {"sent": True}


@inngest_client.create_function(
    fn_id="registration-reference-email",
    name="Account email: registration reference number",
    trigger=inngest.TriggerEvent(event=REGISTRATION_REFERENCE_EMAIL_REQUESTED),
)
def email_registration_reference(ctx: inngest.ContextSync) -> dict:
    data = ctx.event.data
    ctx.step.run("send-email", _send_registration_reference, data["email"], data["reference_number"])
    ctx.logger.info("registration_reference_email_sent registration_id=%s", data["registration_id"])
    return {"sent": True}


@inngest_client.create_function(
    fn_id="registration-decision-email",
    name="Account email: registration approved or rejected",
    trigger=inngest.TriggerEvent(event=REGISTRATION_DECISION_EMAIL_REQUESTED),
)
def email_registration_decision(ctx: inngest.ContextSync) -> dict:
    data = ctx.event.data
    ctx.step.run(
        "send-email",
        _send_registration_decision,
        data["email"],
        data["approved"],
        data.get("rejection_reason", ""),
    )
    ctx.logger.info(
        "registration_decision_email_sent registration_id=%s approved=%s",
        data["registration_id"],
        data["approved"],
    )
    return {"sent": True}


# What config/urls.py registers with Inngest.
FUNCTIONS = [email_staff_account, email_registration_reference, email_registration_decision]

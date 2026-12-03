"""Inngest function that emails a resident when their concern ticket is resolved.

One run per resolution, one step. The event holds only the id of the timeline entry written
when the ticket was resolved: the step reads the ticket, the resident and the remarks fresh and
sends in the same step, so no ticket text is stored in Inngest. Retries follow account_functions.
"""

import inngest

from apps.tickets.models import ConcernTicketUpdate, Status
from apps.users.models import UserStatus

from .account_functions import retry_rules
from .client import inngest_client
from .events import TICKET_RESOLVED_EMAIL_REQUESTED
from .ticket_emails import send_ticket_resolved_email


def _send_resolution(update_id: int) -> str:
    update = (
        ConcernTicketUpdate.objects.select_related("ticket__resident__user").filter(pk=update_id).first()
    )
    if update is None:
        return "skipped"  # the ticket was deleted since

    ticket = update.ticket
    user = ticket.resident.user if ticket.resident else None
    if (
        user is None  # the resident's profile is gone
        or user.status != UserStatus.ACTIVE
        or ticket.status not in (Status.RESOLVED, Status.CLOSED)  # reopened since
    ):
        return "skipped"

    with retry_rules():
        send_ticket_resolved_email(
            user.email,
            ticket_id=ticket.pk,
            ticket_code=ticket.ticket_code,
            description=ticket.description,
            remarks=update.remarks,
        )
    return "sent"


@inngest_client.create_function(
    fn_id="ticket-resolved-email",
    name="Ticket email: concern resolved",
    trigger=inngest.TriggerEvent(event=TICKET_RESOLVED_EMAIL_REQUESTED),
)
def email_ticket_resolved(ctx: inngest.ContextSync) -> dict:
    update_id = ctx.event.data["update_id"]
    result = ctx.step.run("send-email", _send_resolution, update_id)
    ctx.logger.info("ticket_resolved_email update_id=%s result=%s", update_id, result)
    return {"result": result}


# What config/urls.py registers with Inngest.
FUNCTIONS = [email_ticket_resolved]

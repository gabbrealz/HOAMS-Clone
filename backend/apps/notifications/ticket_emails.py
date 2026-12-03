"""Building the ticket resolution email and sending it to the resident.

Plain functions with no Inngest in them, like account_emails.py, and with the same errors
(ResendRateLimited, ResendRejected, anything else as-is).
"""

from django.conf import settings
from django.utils.text import Truncator

from .account_emails import send_templated_email

# The email shows a preview, not the whole text: the button leads to the full ticket.
# Longer text is cut to this many characters, the last being an ellipsis.
PREVIEW_LENGTH = 300


def _preview(text: str) -> str:
    return Truncator(text.strip()).chars(PREVIEW_LENGTH)


def _ticket_url(ticket_id: int) -> str:
    base = settings.FRONTEND_URL.rstrip("/")
    return f"{base}/concerns/{ticket_id}" if base else ""


def send_ticket_resolved_email(
    to_email: str, *, ticket_id: int, ticket_code: str, description: str, remarks: str = ""
) -> None:
    """`remarks` are the ones written when the ticket was resolved. A blank one leaves out the
    "Remarks:" section."""
    heading = "Your concern ticket has been resolved"
    send_templated_email(
        "ticket-resolved",
        to_email,
        heading,
        {
            "heading": heading,
            "ticket_code": ticket_code,
            "description": _preview(description),
            "remarks": _preview(remarks),
            "ticket_url": _ticket_url(ticket_id),
        },
        template="notifications/ticket_resolved_email.html",
    )

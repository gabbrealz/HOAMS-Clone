"""Event names, and the code that sends the trigger event for ticket triage.

    TicketAIAnalysis queued (queue_triage)
      -> TICKET_TRIAGE_REQUESTED     one event per analysis
      -> triage_ticket function      claims the analysis and does the work (functions.py)

This module must not import functions.py: the ticket views import it on every request.
"""

import logging

logger = logging.getLogger(__name__)

# data: {"analysis_id": int}
TICKET_TRIAGE_REQUESTED = "tickets/triage.requested"


def request_triage(analysis_id: int) -> bool:
    """Send the event that starts an analysis. Returns whether it was sent.

    Never raises. An unreachable Inngest must not turn a submitted ticket into an error: the
    analysis stays queued, and the hourly sweep sends the event again.
    """
    # Imported here so nothing from Inngest is loaded while the feature is switched off.
    from django.conf import settings

    if not settings.AI_TRIAGE_ENABLED:
        return False

    import inngest

    from apps.notifications.client import inngest_client

    try:
        inngest_client.send_sync(
            inngest.Event(
                name=TICKET_TRIAGE_REQUESTED,
                # A repeated send for the same analysis is ignored by Inngest (for 24 hours).
                id=f"ticket-triage-analysis-{analysis_id}",
                data={"analysis_id": analysis_id},
            )
        )
    except Exception:
        logger.exception("ticket_triage_not_requested analysis_id=%s", analysis_id)
        return False

    logger.info("ticket_triage_requested analysis_id=%s", analysis_id)
    return True

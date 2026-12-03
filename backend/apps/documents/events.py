"""Event names, and the code that sends the trigger event for document indexing.

    DocumentIndexRun queued (enqueue_index)
      -> DOCUMENT_INDEX_REQUESTED     one event per run
      -> index_document function      claims the run and does the work (functions.py)

This module must not import functions.py: the document views import it on every request.
"""

import logging

logger = logging.getLogger(__name__)

# data: {"run_id": int}
DOCUMENT_INDEX_REQUESTED = "documents/index.requested"


def request_index(run_id: int) -> bool:
    """Send the event that starts a run. Returns whether it was sent.

    Never raises. An unreachable Inngest must not turn a stored document into an error: the run
    stays queued, and the hourly sweep sends the event again.
    """
    # Imported here so nothing from Inngest is loaded while the feature is switched off.
    from django.conf import settings

    if not settings.DOCUMENT_INDEXING_ENABLED:
        return False

    import inngest

    from apps.notifications.client import inngest_client

    try:
        inngest_client.send_sync(
            inngest.Event(
                name=DOCUMENT_INDEX_REQUESTED,
                # A repeated send for the same run is ignored by Inngest (for 24 hours).
                id=f"document-index-run-{run_id}",
                data={"run_id": run_id},
            )
        )
    except Exception:
        logger.exception("document_index_not_requested run_id=%s", run_id)
        return False

    logger.info("document_index_requested run_id=%s", run_id)
    return True

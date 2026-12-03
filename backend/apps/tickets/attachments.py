"""
Ticket attachments.

Files are uploaded to storage *before* the database is touched, so no transaction waits
on the network, and they are removed again if the database write fails. The
`TicketAttachments.file_url` column holds the storage key; serializers turn it into a
short-lived signed URL on the way out.
"""

import logging

from apps.common.storage import ticket_attachment_upload_to

from .models import TicketAttachments

logger = logging.getLogger(__name__)

MAX_ATTACHMENTS = 5  # per request
MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024  # 5 MB, same as the registration ID document
ALLOWED_ATTACHMENT_EXTENSIONS = ["jpg", "jpeg", "png"]


def get_attachment_storage():
    # The instance the model field was built with, so there is one S3 client.
    return TicketAttachments._meta.get_field("file_url").storage


def store_attachments(files) -> list[str]:
    """Upload files, returning their storage keys. All or nothing."""
    storage = get_attachment_storage()
    saved: list[str] = []
    try:
        for file in files:
            saved.append(storage.save(ticket_attachment_upload_to(None, file.name), file))
    except Exception:
        discard_attachments(saved)
        raise
    return saved


def discard_attachments(keys) -> None:
    """Best-effort delete. A failure leaves an orphan file, never a broken request."""
    storage = get_attachment_storage()
    for key in keys:
        try:
            storage.delete(key)
        except Exception:
            logger.warning("Could not delete ticket attachment %s", key, exc_info=True)

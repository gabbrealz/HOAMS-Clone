"""
Stored files for documents.

`Document.file_url` is a text column that holds the storage *key* ("documents/<uuid>.pdf"),
not a URL. Files are uploaded before the database is touched, so no transaction waits on the
network, and they are removed again if the database write fails. Serializers turn a key into a
short-lived signed URL on the way out.
"""

import logging
from functools import lru_cache

from apps.common.storage import document_upload_to, get_file_storage

logger = logging.getLogger(__name__)

MAX_FILE_BYTES = 25 * 1024 * 1024  # 25 MB; the indexer itself accepts up to 50 MB
ALLOWED_EXTENSIONS = ["pdf"]  # the indexer reads PDFs only
PDF_SIGNATURE = b"%PDF-"


@lru_cache(maxsize=1)
def get_storage():
    # One S3 client for the process instead of one per call.
    return get_file_storage()


def signed_url(key: str) -> str:
    return get_storage().url(key)


def store_file(file) -> str:
    """Upload a file and return its storage key."""
    return get_storage().save(document_upload_to(None, file.name), file)


def discard_files(keys) -> None:
    """Best-effort delete. A failure leaves an orphan file, never a broken request."""
    storage = get_storage()
    for key in keys:
        try:
            storage.delete(key)
        except Exception:
            logger.warning("Could not delete document file %s", key, exc_info=True)

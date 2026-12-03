"""
Announcement images.

`Announcement.image_urls` is ArrayField(ImageField), but an ArrayField never uploads
anything: it just stores the strings it is given. So this module does the upload
itself, and the column holds storage *keys* ("announcement_images/<uuid>.jpg").
Serializers turn each key into a short-lived signed URL on the way out.
"""

import logging

from apps.common.storage import announcement_image_upload_to

from .models import Announcement

logger = logging.getLogger(__name__)

MAX_IMAGES = 5
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB, same as the registration ID document
ALLOWED_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png"]


def get_image_storage():
    # The instance the model field was built with, so there is one S3 client.
    return Announcement._meta.get_field("image_urls").base_field.storage


def image_url(key: str) -> str:
    return get_image_storage().url(key)


def store_images(files) -> list[str]:
    """Upload files, returning their storage keys. All or nothing."""
    storage = get_image_storage()
    saved: list[str] = []
    try:
        for file in files:
            saved.append(storage.save(announcement_image_upload_to(None, file.name), file))
    except Exception:
        discard_images(saved)
        raise
    return saved


def discard_images(keys) -> None:
    """Best-effort delete. A failure leaves an orphan file, never a broken request."""
    storage = get_image_storage()
    for key in keys:
        try:
            storage.delete(key)
        except Exception:
            logger.warning("Could not delete announcement image %s", key, exc_info=True)

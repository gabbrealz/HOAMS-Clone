import uuid
from pathlib import Path

from django.conf import settings
from storages.backends.s3 import S3Storage


def get_file_storage():
    """The private Supabase Storage bucket, reached through its S3-compatible API."""
    
    return S3Storage(
        bucket_name=settings.SUPABASE_S3_BUCKET_NAME,
        endpoint_url=settings.SUPABASE_S3_ENDPOINT_URL,
        region_name=settings.SUPABASE_S3_REGION,
        access_key=settings.SUPABASE_S3_ACCESS_KEY_ID,
        secret_key=settings.SUPABASE_S3_SECRET_ACCESS_KEY,
        signature_version="s3v4",
        addressing_style="path",
        default_acl=None,
        querystring_auth=True,
        querystring_expire=settings.ID_DOCUMENT_URL_TTL_SECONDS,
        file_overwrite=False,
        custom_domain=None,
    )


# Never trust the client's filename: use a random name, keep only the extension.
def _random_filename(filename):
    ext = Path(filename).suffix.lower()
    return f"{uuid.uuid4().hex}{ext}"


def id_document_upload_to(instance, filename):
    return f"id_documents/{_random_filename(filename)}"


def announcement_image_upload_to(instance, filename):
    return f"announcements/{_random_filename(filename)}"


def ticket_attachment_upload_to(instance, filename):
    return f"ticket_attachments/{_random_filename(filename)}"


def document_upload_to(instance, filename):
    return f"documents/{_random_filename(filename)}"

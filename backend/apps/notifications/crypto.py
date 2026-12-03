"""Encrypting a secret that has to travel inside an Inngest event.

Events are stored by Inngest (and shown in its dashboard), so a generated password must not be
in one as plain text. The key comes from SECRET_KEY, so only this app can read it back.
"""

import base64
import hashlib

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings

# An event that waits longer than this (Inngest retries over hours, not days) is not decrypted.
TTL_SECONDS = 24 * 60 * 60


def _fernet() -> Fernet:
    key = hashlib.sha256(f"account-email:{settings.SECRET_KEY}".encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt(value: str) -> str:
    return _fernet().encrypt(value.encode("utf-8")).decode("ascii")


def decrypt(token: str) -> str:
    """Raises ValueError for a token that is expired, damaged, or from another SECRET_KEY."""
    try:
        return _fernet().decrypt(token.encode("ascii"), ttl=TTL_SECONDS).decode("utf-8")
    except InvalidToken as exc:
        raise ValueError("The encrypted value in the event could not be read.") from exc

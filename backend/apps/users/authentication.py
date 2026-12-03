# authentication.py
from urllib.parse import urlsplit

from django.conf import settings
from django.utils import timezone
from rest_framework import exceptions
from rest_framework.authentication import TokenAuthentication
from rest_framework.permissions import BasePermission

from apps.users.models import AuthToken

SAFE_METHODS = ("GET", "HEAD", "OPTIONS")


def enforce_trusted_origin(request):
    """
    Origin check for cookie-based auth (CSRF defence across domains).
    Safe methods are skipped. Unsafe methods must carry an Origin (or Referer)
    found in CORS_ALLOWED_ORIGINS, CSRF_TRUSTED_ORIGINS or the request's own
    host. A missing or "null" origin is rejected. Raises PermissionDenied.
    """
    if request.method in SAFE_METHODS:
        return

    origin = request.META.get("HTTP_ORIGIN")
    if not origin:
        referer = request.META.get("HTTP_REFERER")
        if referer:
            parts = urlsplit(referer)
            if parts.scheme and parts.netloc:
                origin = f"{parts.scheme}://{parts.netloc}"

    if not origin or origin == "null":
        raise exceptions.PermissionDenied("Origin header required.")

    origin = origin.strip().rstrip("/").lower()
    allowed = {
        o.strip().rstrip("/").lower()
        for o in [
            *getattr(settings, "CORS_ALLOWED_ORIGINS", []),
            *getattr(settings, "CSRF_TRUSTED_ORIGINS", []),
        ]
    }
    if origin in allowed:
        return

    # The request's own host (host[:port] only; scheme can't be trusted behind a proxy).
    if urlsplit(origin).netloc == request.get_host().lower():
        return

    raise exceptions.PermissionDenied("Cross-site request blocked.")


class TrustedOriginForUnsafeMethods(BasePermission):
    """Rejects unsafe requests from untrusted origins; safe methods always pass."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return True
        enforce_trusted_origin(request)
        return True


class CookieTokenAuthentication(TokenAuthentication):
    """
    Token auth backed by hashed, expiring AuthToken rows.
    Reads the token from the HttpOnly "auth_token" cookie first, then falls back
    to the standard 'Authorization: Token <key>' header.
    Cookie-authenticated unsafe requests must come from an allowed origin.
    """

    def authenticate(self, request):
        cookie_key = request.COOKIES.get("auth_token")

        if cookie_key:
            enforce_trusted_origin(request)
            return self.authenticate_credentials(cookie_key)

        # Header-authenticated requests are not subject to the origin check.
        return super().authenticate(request)

    def authenticate_credentials(self, key):
        try:
            token = AuthToken.objects.select_related("user").get(
                key_hash=AuthToken.hash_key(key)
            )
        except AuthToken.DoesNotExist:
            raise exceptions.AuthenticationFailed("Invalid token.")

        if token.expires_at <= timezone.now():
            token.delete()
            raise exceptions.AuthenticationFailed("Token has expired.")

        user = token.user
        if not user.is_active:
            raise exceptions.AuthenticationFailed("User inactive or deleted.")

        return (user, token)

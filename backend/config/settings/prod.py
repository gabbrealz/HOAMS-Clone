from decouple import config
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403

DEBUG = False

if not SECRET_KEY or SECRET_KEY.startswith("django-insecure"):  # noqa: F405
    raise ImproperlyConfigured(
        "SECRET_KEY must be set to a secure value in production "
        "(missing, or starts with 'django-insecure')."
    )

if not ALLOWED_HOSTS:  # noqa: F405
    raise ImproperlyConfigured("ALLOWED_HOSTS must not be empty in production.")

if INNGEST_ENABLED:  # noqa: F405
    # Inngest dev mode turns off the signature check on /api/inngest, which would let anyone
    # on the internet run the background functions.
    if INNGEST_DEV:  # noqa: F405
        raise ImproperlyConfigured("INNGEST_DEV must not be set in production.")
    if not (INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY):  # noqa: F405
        raise ImproperlyConfigured(
            "EMAILS_ENABLED, DOCUMENT_INDEXING_ENABLED or AI_TRIAGE_ENABLED requires "
            "INNGEST_EVENT_KEY and INNGEST_SIGNING_KEY in production."
        )

# TLS is terminated by the proxy (Render), which sets X-Forwarded-Proto.
# This makes request.is_secure() correct and SECURE_SSL_REDIRECT loop-free.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = config("SECURE_SSL_REDIRECT", default=True, cast=bool)

# Start low; raise to 31536000 (1 year) once HTTPS is verified end to end.
SECURE_HSTS_SECONDS = config("SECURE_HSTS_SECONDS", default=3600, cast=int)
SECURE_HSTS_INCLUDE_SUBDOMAINS = config("SECURE_HSTS_INCLUDE_SUBDOMAINS", default=False, cast=bool)
SECURE_HSTS_PRELOAD = False

SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"

# Copy the base dict and only override the renderers: no browsable API in prod.
REST_FRAMEWORK = {  # noqa: F405
    **REST_FRAMEWORK,  # noqa: F405
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
}

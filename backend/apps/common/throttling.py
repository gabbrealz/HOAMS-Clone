"""Rate-limit classes. All counters live in the shared "throttle" cache."""

import hashlib
from collections.abc import Mapping

from django.core.cache import caches
from rest_framework.exceptions import APIException
from rest_framework.throttling import (
    AnonRateThrottle,
    SimpleRateThrottle,
    UserRateThrottle,
)


class ThrottleCacheMixin:
    """Use the shared DB-backed cache instead of DRF's default (per-process) cache."""

    @property
    def cache(self):
        return caches["throttle"]


class IPRateThrottle(ThrottleCacheMixin, SimpleRateThrottle):
    """Base class: one counter per client IP. Subclasses only set `scope`."""

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class LoginIPThrottle(IPRateThrottle):
    scope = "login_ip"


class LoginEmailThrottle(ThrottleCacheMixin, SimpleRateThrottle):
    scope = "login_email"

    @staticmethod
    def _email_ident(request):
        """SHA-256 of the normalised email, or None if there is no usable email."""
        try:
            data = request.data
        except APIException:
            # Unparseable body: the view will report it; throttle by IP meanwhile.
            return None
        if not isinstance(data, Mapping):
            return None
        email = data.get("email")
        if not isinstance(email, str):
            return None
        email = email.strip().lower()
        if not email:
            return None
        return hashlib.sha256(email.encode("utf-8", "surrogatepass")).hexdigest()

    def get_cache_key(self, request, view):
        ident = self._email_ident(request) or self.get_ident(request)
        return self.cache_format % {"scope": self.scope, "ident": ident}


class RegistrationSubmitThrottle(IPRateThrottle):
    scope = "registration_submit"


class ReferenceLookupThrottle(IPRateThrottle):
    scope = "reference_lookup"


class AnonThrottle(ThrottleCacheMixin, AnonRateThrottle):
    scope = "anon"


class UserThrottle(ThrottleCacheMixin, UserRateThrottle):
    scope = "user"


class TicketAIRerunThrottle(ThrottleCacheMixin, UserRateThrottle):
    """Each re-run costs Gemini calls, so it is limited per staff member on top of the general limit."""

    scope = "ticket_ai_rerun"

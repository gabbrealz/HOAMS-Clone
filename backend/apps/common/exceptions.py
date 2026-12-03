"""
One error shape for every API view.

    {
      "error": {
        "code": "validation_error",          # stable, safe to branch on
        "message": "Some fields are invalid. Please review and try again.",
        "details": {
          "fields": {                        # only for validation errors
            "password": [
              {"code": "password_no_digit", "message": "Password must contain at least one number."}
            ],
            "non_field_errors": [...]        # errors not tied to one field
          }
        }
      }
    }

Other errors (401, 403, 404, 409, 429, ...) use the same envelope with
`details` empty (429 adds `retry_after` in seconds). Nested errors are flattened
to dotted paths, e.g. "roles.0".

Registered via REST_FRAMEWORK["EXCEPTION_HANDLER"] in settings.
"""

import logging
import math

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.response import Response
from rest_framework.serializers import as_serializer_error
from rest_framework.settings import api_settings
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


def _is_leaf(detail) -> bool:
    """A single error as produced by ValidationError.get_full_details()."""
    return (
        isinstance(detail, dict)
        and set(detail) == {"message", "code"}
        and isinstance(detail["message"], str)
    )


def _flatten(detail, path=""):
    """Turn DRF's nested full-details structure into {"dotted.path": [{code, message}, ...]}."""
    flat = {}

    def merge(other):
        for key, errors in other.items():
            flat.setdefault(key, []).extend(errors)

    if _is_leaf(detail):
        key = path or api_settings.NON_FIELD_ERRORS_KEY
        flat[key] = [{"code": detail["code"], "message": str(detail["message"])}]
    elif isinstance(detail, dict):
        for key, value in detail.items():
            merge(_flatten(value, f"{path}.{key}" if path else str(key)))
    elif isinstance(detail, list):
        for index, item in enumerate(detail):
            # Plain messages belong to the current path; nested structures
            # (per-item errors from many=True / ListField) get the item index.
            if _is_leaf(item):
                child_path = path
            else:
                child_path = f"{path}.{index}" if path else str(index)
            merge(_flatten(item, child_path))
    return flat


def _validation_message(fields) -> str:
    non_field = fields.get(api_settings.NON_FIELD_ERRORS_KEY)
    if non_field and len(fields) == 1:
        # e.g. "Invalid email or password." can be shown as-is.
        return non_field[0]["message"]
    return "Some fields are invalid. Please review and try again."


def _error_code(exc) -> str:
    codes = exc.get_codes()
    return codes if isinstance(codes, str) else str(exc.default_code)


def _error_message(exc) -> str:
    return str(exc.detail) if isinstance(exc.detail, str) else str(exc.default_detail)


def custom_exception_handler(exc, context):
    # Normalise Django exceptions first so we always work with DRF ones.
    # (Not passing Http404's args on purpose: they name the model, which leaks internals.)
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, DjangoPermissionDenied):
        exc = exceptions.PermissionDenied()
    elif isinstance(exc, DjangoValidationError):
        exc = exceptions.ValidationError(as_serializer_error(exc))

    response = drf_exception_handler(exc, context)
    if response is None:
        return _server_error(exc, context)

    details = {}
    if isinstance(exc, exceptions.ValidationError):
        fields = _flatten(exc.get_full_details())
        code = "validation_error"
        message = _validation_message(fields)
        details["fields"] = fields
    else:
        code = _error_code(exc)
        message = _error_message(exc)
        if isinstance(exc, exceptions.Throttled) and exc.wait is not None:
            details["retry_after"] = math.ceil(exc.wait)

    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response


def _server_error(exc, context):
    """Caller did nothing wrong: log the real cause, tell the client nothing about it."""
    view = context.get("view")
    logger.error(
        "Unhandled exception in %s",
        view.__class__.__name__ if view is not None else "unknown view",
        exc_info=exc,
    )
    return Response(
        {
            "error": {
                "code": "server_error",
                "message": "Something went wrong on our side. Please try again later.",
                "details": {},
            }
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )

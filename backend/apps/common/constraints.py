from django.db import models
from django.db.models import Q

from apps.common.validators import (
    EMAIL_PATTERN,
    MIDDLE_INITIAL_PATTERN,
    NAME_PATTERN,
    PHONE_PATTERN,
)


def personal_info_constraints():
    """
    CHECK constraints for models with first_name, last_name, middle_initial,
    email and phone columns. They use the same patterns as the serializer
    validators, so anything the API accepts the database accepts too.

    Usage:  class Meta: constraints = personal_info_constraints()
    (or splat it into a larger list). The %(app_label)s / %(class)s placeholders
    keep constraint names unique per model.

    Passwords are not covered: only a hash is stored, so the policy can only be
    enforced on the raw value, at the API boundary.
    """
    return [
        models.CheckConstraint(
            condition=Q(first_name__regex=NAME_PATTERN),
            name="%(app_label)s_%(class)s_first_name_valid",
            violation_error_message="Enter a valid first name.",
        ),
        models.CheckConstraint(
            condition=Q(last_name__regex=NAME_PATTERN),
            name="%(app_label)s_%(class)s_last_name_valid",
            violation_error_message="Enter a valid last name.",
        ),
        # Optional: empty string means "none".
        models.CheckConstraint(
            condition=Q(middle_initial="") | Q(middle_initial__regex=MIDDLE_INITIAL_PATTERN),
            name="%(app_label)s_%(class)s_middle_initial_valid",
            violation_error_message="Enter a single letter, optionally followed by a period.",
        ),
        models.CheckConstraint(
            condition=Q(email__regex=EMAIL_PATTERN),
            name="%(app_label)s_%(class)s_email_valid",
            violation_error_message="Enter a valid email address.",
        ),
        # Optional: empty string means "none".
        models.CheckConstraint(
            condition=Q(phone="") | Q(phone__regex=PHONE_PATTERN),
            name="%(app_label)s_%(class)s_phone_valid",
            violation_error_message="Enter a valid phone number.",
        ),
    ]

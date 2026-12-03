"""
Reusable validators for the personal-info and credential fields that several
models share (User, RegistrationApplication, ...).

The regex *patterns* defined here are the single source of truth. They feed:
  * the validators below (used by apps.common.fields at the API boundary), and
  * apps.common.constraints (database CHECK constraints),
so the two layers cannot drift apart.

Patterns only use syntax that behaves identically in Python's `re` and in
PostgreSQL's regex engine: explicit [0-9] instead of \\d, \\A ... \\Z anchors
instead of ^ ... $, and explicit letter ranges instead of \\w or \\p{L}.
"""

import string

from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.core.validators import validate_email as django_validate_email

# --- Patterns & limits -------------------------------------------------------

# Basic Latin + Latin-1 Supplement + Latin Extended-A (covers e.g. ñ, é, ü).
_LETTERS = "A-Za-zÀ-ÖØ-öø-ÿĀ-ſ"

# Letters, with single spaces / hyphens / apostrophes between words and an
# optional trailing period per word: "Maria", "Ma. Theresa", "O'Brien", "Anne-Marie".
NAME_PATTERN = rf"\A[{_LETTERS}]+\.?(?:[ '’-][{_LETTERS}]+\.?)*\Z"
NAME_MAX_LENGTH = 150

# One letter, optionally followed by a period: "M" or "M.".
MIDDLE_INITIAL_PATTERN = rf"\A[{_LETTERS}]\.?\Z"
MIDDLE_INITIAL_MAX_LENGTH = 2

# 09XXXXXXXXX (11 digits, no dashes)
PHONE_PATTERN = r"\A09[0-9]{9}\Z"
PHONE_MAX_LENGTH = 11

# Deliberately coarse. Django's own validate_email does the fine-grained check;
# this only guarantees a shape the DB CHECK constraint is guaranteed to accept.
EMAIL_PATTERN = r"\A[^@\s]+@[^@\s]+\.[^@\s]+\Z"
EMAIL_MAX_LENGTH = 254

PASSWORD_MAX_LENGTH = 64

# --- Validators --------------------------------------------------------------

validate_number_only = RegexValidator(
    regex=r'^\d+$',
    message="Enter numbers only",
    code="invalid_number"
)

validate_person_name = RegexValidator(
    regex=NAME_PATTERN,
    message="Enter a valid name (letters, spaces, hyphens, apostrophes and periods only).",
    code="invalid_name",
)

validate_middle_initial = RegexValidator(
    regex=MIDDLE_INITIAL_PATTERN,
    message="Enter a single letter, optionally followed by a period (e.g. M or M.).",
    code="invalid_middle_initial",
)

validate_phone_number = RegexValidator(
    regex=PHONE_PATTERN,
    message="Enter a valid phone number in the format 09XXXXXXXXX.",
    code="invalid_phone",
)

_EMAIL_ERROR = "Enter a valid email address."
_validate_email_shape = RegexValidator(regex=EMAIL_PATTERN, message=_EMAIL_ERROR, code="invalid_email")


def validate_email_address(value):
    """Django's email validation plus the shared shape check, with one error code."""
    try:
        django_validate_email(value)
    except ValidationError:
        raise ValidationError(_EMAIL_ERROR, code="invalid_email") from None
    _validate_email_shape(value)


class PasswordPolicyValidator:
    """
    Password composition rules: at most `max_length` characters, at least one
    uppercase letter, one lowercase letter and one number.

    Registered in AUTH_PASSWORD_VALIDATORS next to Django's built-in validators,
    so django.contrib.auth.password_validation.validate_password() enforces the
    whole policy everywhere it is used (the API, createsuperuser, changepassword,
    the admin's password forms, ...). The minimum length is left to Django's
    MinimumLengthValidator.

    Every failed rule is reported at once, each with its own error code, so the
    frontend can show them all and branch on the code.
    """

    def __init__(self, max_length=PASSWORD_MAX_LENGTH):
        self.max_length = max_length

    def validate(self, password, user=None):
        errors = []
        if len(password) > self.max_length:
            errors.append(ValidationError(
                "Password must be at most %(max_length)d characters long.",
                code="password_too_long",
                params={"max_length": self.max_length},
            ))
        if not any(ch.isupper() for ch in password):
            errors.append(ValidationError(
                "Password must contain at least one uppercase letter.",
                code="password_no_uppercase",
            ))
        if not any(ch.islower() for ch in password):
            errors.append(ValidationError(
                "Password must contain at least one lowercase letter.",
                code="password_no_lowercase",
            ))
        if not any(ch in string.digits for ch in password):
            errors.append(ValidationError(
                "Password must contain at least one number.",
                code="password_no_digit",
            ))
        if errors:
            raise ValidationError(errors)

    def get_help_text(self):
        return (
            f"Your password must be at most {self.max_length} characters long and "
            "contain at least one uppercase letter, one lowercase letter and one number."
        )

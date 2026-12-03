"""
Reusable serializer fields. Declare them on any Serializer or ModelSerializer
instead of repeating validators:

    first_name = NameField()
    email = EmailAddressField()
    password = PasswordField()

Defaults can still be overridden per use, e.g. NameField(required=False).
"""

from django.contrib.auth.password_validation import validate_password

from rest_framework import serializers
from apps.common import validators


class NameField(serializers.CharField):
    """First or last name. Required, non-blank."""

    default_validators = [validators.validate_person_name]

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", validators.NAME_MAX_LENGTH)
        super().__init__(**kwargs)


class MiddleInitialField(serializers.CharField):
    """Optional: may be omitted or blank."""

    default_validators = [validators.validate_middle_initial]

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", validators.MIDDLE_INITIAL_MAX_LENGTH)
        kwargs.setdefault("required", False)
        kwargs.setdefault("allow_blank", True)
        super().__init__(**kwargs)


class PhoneNumberField(serializers.CharField):
    """Format 09XXXXXXXXX. Optional: may be omitted or blank."""

    default_validators = [validators.validate_phone_number]

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", validators.PHONE_MAX_LENGTH)
        kwargs.setdefault("required", False)
        kwargs.setdefault("allow_blank", True)
        super().__init__(**kwargs)


class EmailAddressField(serializers.CharField):
    """
    Deliberately a CharField, not serializers.EmailField: DRF's EmailField adds
    its own validator on top of ours and would report the same error twice.

    The returned value is stripped and lower-cased (the stored form).
    """

    default_validators = [validators.validate_email_address]

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", validators.EMAIL_MAX_LENGTH)
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        return super().to_internal_value(data).strip().lower()


class PasswordField(serializers.CharField):
    """
    Write-only password, checked with Django's validate_password(), so the
    rules are whatever AUTH_PASSWORD_VALIDATORS says (the same policy that
    createsuperuser, changepassword and the admin enforce).

    Length is enforced by those validators (not min_length/max_length) so that
    it is reported together with the other rules, and whitespace is never
    trimmed: stripping would silently change what the user typed.
    """

    default_validators = [validate_password]

    def __init__(self, **kwargs):
        kwargs.setdefault("write_only", True)
        kwargs.setdefault("trim_whitespace", False)
        kwargs.setdefault("style", {"input_type": "password"})
        super().__init__(**kwargs)

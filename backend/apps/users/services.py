import secrets
from datetime import timedelta
from typing import List, Union

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.users.models import AuthToken, User, UserRole, UserStatus, RESIDENT_ROLES, UserRoleAssignment
from apps.residents.models import Resident


@transaction.atomic
def register_user(*, email, password, first_name="", last_name="", middle_initial="", phone=""):
    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name,
        middle_initial=middle_initial,
        last_name=last_name,
        phone=phone,
    )
    # Assign default resident role
    UserRoleAssignment.objects.create(user=user, role=UserRole.RESIDENT)
    return user


@transaction.atomic
def create_staff_account(*, email, password, first_name="", middle_initial="", last_name="", phone=""):
    user = User.objects.create_user(
        email=email,
        password=password,
        first_name=first_name,
        middle_initial=middle_initial,
        last_name=last_name,
        phone=phone,
    )
    # Assign administrative staff role to staff accounts
    UserRoleAssignment.objects.create(user=user, role=UserRole.ADMINISTRATIVE_STAFF)
    return user


@transaction.atomic
def update_user(*, user: User, data: dict) -> User:
    allowed_fields = ["first_name", "last_name", "middle_initial", "phone"]
    updated_fields = []
    for field in allowed_fields:
        if field in data:
            setattr(user, field, data[field])
            updated_fields.append(field)
    if updated_fields:
        user.save(update_fields=updated_fields + ["updated_at"])
    return user


@transaction.atomic
def assign_roles(*, user: User, roles: List[Union[str, UserRole]]) -> User:
    # Normalize input roles and resident roles to plain strings (handling Enums if passed)
    target_roles = [r.value if hasattr(r, "value") else str(r) for r in roles]
    resident_roles = {r.value if hasattr(r, "value") else str(r) for r in RESIDENT_ROLES}

    # Require an existing Resident record if assigning any resident-side role
    has_resident_role = any(r in resident_roles for r in target_roles)
    if has_resident_role and not Resident.objects.filter(user=user).exists():
        raise ValidationError(
            {"roles": "Cannot assign a resident role to a user without a profile in the residents table."}
        )

    # Replace only non-administrator assignments; user_administrator is never deleted here
    UserRoleAssignment.objects.filter(user=user).exclude(
        role=UserRole.USER_ADMINISTRATOR
    ).delete()

    UserRoleAssignment.objects.bulk_create(
        [UserRoleAssignment(user=user, role=role) for role in set(target_roles)],
        ignore_conflicts=True,
    )

    # Drop cached roles/prefetch so the response reflects the new assignments
    user.refresh_role_cache()

    return user


@transaction.atomic
def deactivate_user(*, user: User) -> User:
    """Soft-deletes by marking the account inactive rather than removing the row,
    since users are referenced by residents, concern_tickets, announcements, and
    documents elsewhere in the schema. `is_active` is derived from `status`.
    All of the user's auth tokens are revoked."""
    user.status = UserStatus.INACTIVE
    user.save(update_fields=["status", "updated_at"])
    revoke_all_auth_tokens(user)
    return user


@transaction.atomic
def issue_auth_token(user: User):
    """Create a new token for this login. Returns (raw_key, token).
    The raw key is never stored; only its SHA-256 hash is."""
    now = timezone.now()
    AuthToken.objects.filter(user=user, expires_at__lte=now).delete()
    raw_key = secrets.token_urlsafe(32)
    token = AuthToken.objects.create(
        user=user,
        key_hash=AuthToken.hash_key(raw_key),
        expires_at=now + timedelta(seconds=settings.AUTH_TOKEN_TTL_SECONDS),
    )
    return raw_key, token


def revoke_auth_token(token: AuthToken) -> None:
    """Revoke a single token (one device)."""
    AuthToken.objects.filter(pk=token.pk).delete()


def revoke_auth_token_by_key(raw_key: str) -> None:
    """Revoke the token matching this raw key. Unknown/stale keys are ignored."""
    if not raw_key:
        return
    AuthToken.objects.filter(key_hash=AuthToken.hash_key(raw_key)).delete()


def revoke_all_auth_tokens(user: User) -> None:
    """Revoke every token of the user (all devices)."""
    AuthToken.objects.filter(user=user).delete()

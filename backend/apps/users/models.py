import hashlib

from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.db import models
from django.db.models.functions import Lower

from apps.common.constraints import personal_info_constraints
from apps.common.validators import MIDDLE_INITIAL_MAX_LENGTH, NAME_MAX_LENGTH, PHONE_MAX_LENGTH
from apps.users.managers import UserManager


class UserRole(models.TextChoices):
    RESIDENT = "resident", "Resident"
    ADMINISTRATIVE_STAFF = "administrative_staff", "Administrative Staff"
    BOARD_MEMBER = "board_member", "Board Member"
    USER_ADMINISTRATOR = "user_administrator", "User Administrator"

RESIDENT_ROLES = frozenset({UserRole.RESIDENT, UserRole.BOARD_MEMBER})
STAFF_ROLES = frozenset({UserRole.ADMINISTRATIVE_STAFF, UserRole.BOARD_MEMBER})


class UserStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    SUSPENDED = "suspended", "Suspended"


class User(AbstractBaseUser, PermissionsMixin):
    Role = UserRole

    email = models.EmailField(unique=True)
    first_name = models.CharField(max_length=NAME_MAX_LENGTH)
    last_name = models.CharField(max_length=NAME_MAX_LENGTH)
    middle_initial = models.CharField(max_length=MIDDLE_INITIAL_MAX_LENGTH, blank=True)
    phone = models.CharField(max_length=PHONE_MAX_LENGTH, blank=True)

    status = models.CharField(max_length=20, choices=UserStatus.choices, default=UserStatus.ACTIVE)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    STAFF_ROLES = {UserRole.ADMINISTRATIVE_STAFF, UserRole.BOARD_MEMBER, UserRole.USER_ADMINISTRATOR}

    class Meta:
        db_table = "users"
        constraints = [
            *personal_info_constraints(),
            models.UniqueConstraint(
                Lower("email"),
                name="users_user_email_ci_unique",
                violation_error_message="An account with this email already exists.",
            ),
        ]

    def clean(self):
        super().clean()
        self.email = type(self).objects.normalize_email(self.email)
    def __str__(self):
        return self.email

    @property
    def is_staff(self) -> bool:
        return bool(self.get_role_set() & self.STAFF_ROLES)

    def get_role_set(self) -> frozenset:
        """Role strings for this user, computed once per instance.
        Uses a role_assignments prefetch if present."""
        cached = self.__dict__.get("_role_set_cache")
        if cached is None:
            cached = frozenset(a.role for a in self.role_assignments.all())
            self._role_set_cache = cached
        return cached

    def refresh_role_cache(self) -> None:
        """Drop the cached role set and the role_assignments prefetch cache."""
        self.__dict__.pop("_role_set_cache", None)
        prefetched = getattr(self, "_prefetched_objects_cache", None)
        if prefetched:
            prefetched.pop("role_assignments", None)

    @property
    def is_active(self) -> bool:
        return self.status == UserStatus.ACTIVE


class UserRoleAssignment(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="role_assignments")
    role = models.CharField(max_length=30, choices=UserRole.choices)

    class Meta:
        db_table = "user_roles"
        unique_together = ["user", "role"]


class AuthToken(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="auth_tokens")
    key_hash = models.CharField(max_length=64, unique=True)  # SHA-256 hex of the raw key
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField(db_index=True)

    class Meta:
        db_table = "auth_tokens"

    def __str__(self):
        return f"AuthToken<{self.user_id}>"

    @staticmethod
    def hash_key(raw_key: str) -> str:
        return hashlib.sha256(raw_key.encode("utf-8")).hexdigest()

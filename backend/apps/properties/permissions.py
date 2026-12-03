from rest_framework.permissions import BasePermission

from apps.users.models import UserRole

# Roles that may manage every property. The one place this rule is written down,
# so views never hard-code role checks.
PROPERTY_MANAGER_ROLES = frozenset({UserRole.ADMINISTRATIVE_STAFF, UserRole.BOARD_MEMBER})


def is_property_manager(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and user.get_role_set() & PROPERTY_MANAGER_ROLES
    )


class IsPropertyManager(BasePermission):
    """Allows administrative staff and board members."""

    def has_permission(self, request, view):
        return is_property_manager(request.user)


class IsPropertyOwner(BasePermission):
    """Allows the resident who owns the property (property.owner.user == request.user).

    IsSelfRole can't be used here: it looks for `user_id` on the object, and a
    Property only reaches its user through owner -> user. A property with no
    owner is never accessible through this class.
    """

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        owner = obj.owner
        return owner is not None and owner.user_id == request.user.pk

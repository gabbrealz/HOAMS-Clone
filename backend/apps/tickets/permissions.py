from rest_framework.permissions import BasePermission

from apps.users.models import STAFF_ROLES, UserRole


def is_ticket_manager(user) -> bool:
    return bool(user and user.is_authenticated and user.get_role_set() & STAFF_ROLES)


def is_ticket_resident(user) -> bool:
    return bool(user and user.is_authenticated and UserRole.RESIDENT in user.get_role_set())


class IsTicketManager(BasePermission):
    """Allows administrative staff and board members."""

    def has_permission(self, request, view):
        return is_ticket_manager(request.user)


class IsTicketResident(BasePermission):
    """Allows accounts with the resident role."""

    def has_permission(self, request, view):
        return is_ticket_resident(request.user)


class CanViewTickets(BasePermission):
    """Allows staff, board members and residents. What each may see is decided by the
    queryset: managers get every ticket, residents only their own."""

    def has_permission(self, request, view):
        return is_ticket_manager(request.user) or is_ticket_resident(request.user)

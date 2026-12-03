from rest_framework.permissions import BasePermission

# Module-level constants from users.models, not the User.STAFF_ROLES class attribute:
# that one also contains user_administrator, who does not manage documents.
from apps.users.models import RESIDENT_ROLES, STAFF_ROLES

# administrative_staff + board_member: upload, edit, replace the file, delete.
MANAGER_ROLES = STAFF_ROLES
# administrative_staff + board_member + resident: browse and download.
VIEWER_ROLES = MANAGER_ROLES | RESIDENT_ROLES


def _has_any_role(user, roles) -> bool:
    return bool(user and user.is_authenticated and user.get_role_set() & roles)


def is_document_manager(user) -> bool:
    return _has_any_role(user, MANAGER_ROLES)


class IsDocumentManager(BasePermission):
    """Allows administrative staff and board members."""

    def has_permission(self, request, view):
        return is_document_manager(request.user)


class CanViewDocuments(BasePermission):
    """Allows residents, administrative staff and board members."""

    def has_permission(self, request, view):
        return _has_any_role(request.user, VIEWER_ROLES)

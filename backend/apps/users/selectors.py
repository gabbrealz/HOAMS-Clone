from django.shortcuts import get_object_or_404

from apps.users.models import User, UserRoleAssignment


def get_user_by_id(*, user_id: int) -> User:
    # get_object_or_404 so an unknown id is a 404, not a 500.
    return get_object_or_404(User.objects.prefetch_related("role_assignments"), id=user_id)


def get_user_by_email(*, email: str) -> User | None:
    return User.objects.filter(email__iexact=email).first()


def list_users(*, role: str | None = None, status: str | None = None):
    qs = User.objects.prefetch_related("role_assignments").order_by("email")
    if role:
        qs = qs.filter(role_assignments__role=role)
    if status:
        qs = qs.filter(status=status)
    return qs

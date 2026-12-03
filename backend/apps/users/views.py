from django.conf import settings
from rest_framework import generics, permissions, status
from rest_framework.parsers import JSONParser
from rest_framework.response import Response
from rest_framework.views import APIView
from django.db.models import prefetch_related_objects

from apps.common.throttling import LoginEmailThrottle, LoginIPThrottle
from apps.notifications.events import request_staff_account_email
from apps.users.authentication import TrustedOriginForUnsafeMethods
from apps.users.models import UserRole
from apps.users.permissions import (
    RequireHigherPrivilege,
    IsSelfRole,
    IsBoardMemberRole,
    IsAdministrativeStaffRole,
    IsUserAdministratorRole
)
from apps.users.selectors import get_user_by_id, list_users
from apps.users.serializers import (
    LoginSerializer,
    RoleUpdateSerializer,
    StaffAccountCreateSerializer,
    UserSerializer,
    UserUpdateSerializer,
)
from apps.users.services import (
    assign_roles,
    deactivate_user,
    issue_auth_token,
    revoke_auth_token_by_key,
    update_user,
)


AUTH_COOKIE_NAME = "auth_token"


def set_auth_cookie(response, raw_key):
    """Set the HttpOnly auth cookie. Attributes come from settings.AUTH_COOKIE_*."""
    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value=raw_key,
        max_age=settings.AUTH_TOKEN_TTL_SECONDS,
        path="/",
        domain=settings.AUTH_COOKIE_DOMAIN,
        secure=settings.AUTH_COOKIE_SECURE,
        httponly=True,                           # Prevents JavaScript reading (XSS protection)
        samesite=settings.AUTH_COOKIE_SAMESITE,  # Cross-site sends are gated by the Origin check
    )


def clear_auth_cookie(response):
    """Expire the auth cookie with exactly the attributes used by set_auth_cookie."""
    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value="",
        max_age=0,
        expires="Thu, 01 Jan 1970 00:00:00 GMT",
        path="/",
        domain=settings.AUTH_COOKIE_DOMAIN,
        secure=settings.AUTH_COOKIE_SECURE,
        httponly=True,
        samesite=settings.AUTH_COOKIE_SAMESITE,
    )


def _get_raw_auth_key(request):
    """Raw token from the auth cookie, else from 'Authorization: Token <key>'."""
    raw_key = request.COOKIES.get(AUTH_COOKIE_NAME)
    if raw_key:
        return raw_key

    parts = request.headers.get("Authorization", "").split()
    if len(parts) == 2 and parts[0].lower() == "token":
        return parts[1]
    return None


class StaffAccountCreateView(generics.CreateAPIView):
    serializer_class = StaffAccountCreateSerializer
    permission_classes = [IsUserAdministratorRole]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        request_staff_account_email(user.pk, user.email, serializer.validated_data["password"])
        # No token: the account belongs to the new staff member, not the caller.
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny, TrustedOriginForUnsafeMethods]
    parser_classes = [JSONParser]  # JSON only: cross-site HTML form posts are rejected
    throttle_classes = [LoginIPThrottle, LoginEmailThrottle]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]

        # 1. Fetch related roles for the existing user instance (1 query instead of 2)
        prefetch_related_objects([user], "role_assignments")

        # 2. Issue a NEW token for this login (other devices keep their own)
        raw_key, _token = issue_auth_token(user)

        # 3. Construct JSON response payload
        payload = {
            "user": UserSerializer(user).data,
            "message": "Login successful"
        }
        if settings.AUTH_RETURN_TOKEN_IN_BODY:
            # Weakens HttpOnly protection; see AUTH_RETURN_TOKEN_IN_BODY in settings/base.py.
            payload["token"] = raw_key
        response = Response(payload)

        # 4. Set HttpOnly cookie
        set_auth_cookie(response, raw_key)
        return response


class LogoutView(APIView):
    # No authentication: a stale, expired or invalid cookie must never block logout.
    authentication_classes = []
    permission_classes = [permissions.AllowAny, TrustedOriginForUnsafeMethods]
    parser_classes = [JSONParser]

    def post(self, request):
        # 1. Revoke only this device's token, if the key matches a row (never raises)
        raw_key = _get_raw_auth_key(request)
        if raw_key:
            revoke_auth_token_by_key(raw_key)

        # 2. Always answer 200 and always expire the cookie
        response = Response({"message": "Logout successful"})
        clear_auth_cookie(response)
        return response


class UserMeView(APIView):
    """
    GET /api/users/me/
    Returns the current authenticated user's profile and roles.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user

        # Efficiently fetch roles for serializer
        prefetch_related_objects([user], "role_assignments")

        return Response(UserSerializer(user).data)


class UserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole | IsUserAdministratorRole]

    def get_queryset(self):
        qs = list_users(
            role=self.request.query_params.get("role"),
            status=self.request.query_params.get("status"),
        )
        return qs.exclude(role_assignments__role=UserRole.USER_ADMINISTRATOR).distinct()


class UserDetailView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated, IsSelfRole | IsAdministrativeStaffRole | IsBoardMemberRole | IsUserAdministratorRole]

    def get_object(self):
        user = get_user_by_id(user_id=self.kwargs["pk"])
        self.check_object_permissions(self.request, user)
        return user


class UserUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsSelfRole | RequireHigherPrivilege]

    def patch(self, request, pk):
        user = get_user_by_id(user_id=pk)
        self.check_object_permissions(request, user)
        serializer = UserUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = update_user(user=user, data=serializer.validated_data)
        return Response(UserSerializer(user).data)


class RoleUpdateView(APIView):
    permission_classes = [IsUserAdministratorRole]

    def patch(self, request, pk):
        user = get_user_by_id(user_id=pk)
        self.check_object_permissions(request, user)
        serializer = RoleUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = assign_roles(user=user, roles=serializer.validated_data["roles"])

        return Response(UserSerializer(user).data)


class UserDeleteView(APIView):
    permission_classes = [RequireHigherPrivilege]

    def delete(self, request, pk):
        user = get_user_by_id(user_id=pk)
        self.check_object_permissions(request, user)
        deactivate_user(user=user)
        return Response(status=status.HTTP_204_NO_CONTENT)

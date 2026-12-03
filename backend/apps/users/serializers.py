from django.contrib.auth import authenticate
from rest_framework import serializers

from apps.common.fields import EmailAddressField, MiddleInitialField, NameField, PasswordField, PhoneNumberField
from apps.users.models import User, UserRole
from apps.users.selectors import get_user_by_email
from apps.users.services import create_staff_account


class UserSerializer(serializers.ModelSerializer):
    roles = serializers.SlugRelatedField(
        many=True,
        read_only=True,
        slug_field="role",
        source="role_assignments"
    )

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "middle_initial", "phone",
            "status", "is_active", "roles",
        ]
        read_only_fields = fields


class StaffAccountCreateSerializer(serializers.ModelSerializer):
    email = EmailAddressField()
    password = PasswordField()
    first_name = NameField()
    middle_initial = MiddleInitialField()  # optional
    last_name = NameField()
    phone = PhoneNumberField()  # optional

    class Meta:
        model = User
        fields = ["email", "password", "first_name", "middle_initial", "last_name", "phone"]

    def validate_email(self, value):
        # Declaring `email` explicitly drops the auto-generated UniqueValidator,
        # so check here (case-insensitively, like the rest of the codebase).
        if get_user_by_email(email=value) is not None:
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, validated_data):
        return create_staff_account(**validated_data)


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    # Format rules are not applied at login (older accounts must still work),
    # but whitespace must not be trimmed or it would differ from what was registered.
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]

        user = authenticate(
            request=self.context.get("request"),
            username=email,
            password=password,
        )
        if user is None:
            # ModelBackend returns None for inactive users, so check separately.
            # Only reveal "not active" when the password is correct.
            candidate = get_user_by_email(email=email)
            if (
                candidate is not None
                and not candidate.is_active
                and candidate.check_password(password)
            ):
                raise serializers.ValidationError("This account is not active.")
            raise serializers.ValidationError("Invalid email or password.")

        attrs["user"] = user
        return attrs


class UserUpdateSerializer(serializers.ModelSerializer):
    first_name = NameField()
    last_name = NameField()
    middle_initial = MiddleInitialField()
    phone = PhoneNumberField()

    class Meta:
        model = User
        fields = ["first_name", "last_name", "middle_initial", "phone"]


class RoleUpdateSerializer(serializers.Serializer):
    roles = serializers.ListField(
        child=serializers.ChoiceField(choices=UserRole.choices),
        allow_empty=False,
    )

    def validate_roles(self, value):
        roles_set = set(value)

        # 1. Prevent assigning User Administrator role
        admin_role_values = {UserRole.USER_ADMINISTRATOR, "user_administrator"}
        if roles_set.intersection(admin_role_values):
            raise serializers.ValidationError(
                "Assigning the User Administrator role is not allowed."
            )

        # 2. Prevent simultaneous Board Member and Administrative Staff roles
        has_board = bool(roles_set.intersection({UserRole.BOARD_MEMBER, "board_member"}))
        has_staff = bool(roles_set.intersection({UserRole.ADMINISTRATIVE_STAFF, "administrative_staff"}))

        if has_board and has_staff:
            raise serializers.ValidationError(
                "A user cannot simultaneously be both a Board Member and Administrative Staff."
            )

        # The resident-profile requirement is enforced in services.assign_roles (400 on "roles").
        return list(roles_set)

    def save(self, **kwargs):
        return self.validated_data
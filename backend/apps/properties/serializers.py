from django.utils import timezone
from rest_framework import serializers

from .models import Property, Street


class StreetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Street
        fields = ["id", "name"]
        read_only_fields = fields


class PropertySerializer(serializers.ModelSerializer):
    # Responses carry one display string. The two parts it is built from are
    # write-only: sent on create and edit, never returned.
    address = serializers.CharField(read_only=True)
    house_number = serializers.CharField(max_length=20, write_only=True)
    street = serializers.PrimaryKeyRelatedField(queryset=Street.objects.all(), write_only=True)

    # Convenience read-only fields from the linked Resident -> User models
    owner_name = serializers.SerializerMethodField()
    owner_email = serializers.EmailField(source="owner.user.email", read_only=True, default=None)
    occupancy_status_display = serializers.CharField(source="get_occupancy_status_display", read_only=True)

    class Meta:
        model = Property
        fields = [
            "id",
            "address",          # "<house_number> <street name>", read-only
            "house_number",     # write-only
            "street",           # Street PK, write-only
            "owner",            # Accepts Resident PK on write
            "owner_name",       # Friendly read-only name
            "owner_email",      # Friendly read-only email
            "occupancy_status",
            "occupancy_status_display",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_owner_name(self, obj):
        # User has no get_full_name(), so the old source="owner.user.get_full_name"
        # raised AttributeError, which `default=None` silently turned into None.
        if obj.owner is None:
            return None
        user = obj.owner.user
        return f"{user.first_name} {user.last_name}".strip()

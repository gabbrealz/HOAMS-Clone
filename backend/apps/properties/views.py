import logging

from rest_framework import generics, permissions
from rest_framework.pagination import PageNumberPagination

from apps.properties.permissions import IsPropertyManager, IsPropertyOwner, is_property_manager
from apps.properties.selectors import list_properties, list_properties_owned_by, list_streets
from apps.properties.serializers import PropertySerializer, StreetSerializer
from apps.properties.services import delete_property

audit_logger = logging.getLogger("audit")


class PropertyPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200


class PropertyListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/properties/  List all properties.
    POST /api/properties/  Create a property.

    Administrative staff and board members only.
    """

    serializer_class = PropertySerializer
    permission_classes = [IsPropertyManager]
    pagination_class = PropertyPagination

    def get_queryset(self):
        return list_properties()

    def perform_create(self, serializer):
        prop = serializer.save()
        audit_logger.info(
            "property_created staff_user_id=%s property_id=%s",
            self.request.user.pk,
            prop.pk,
        )


class PropertyDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/properties/<id>/  Administrative staff, board members, or the property's owner.
    PATCH  /api/properties/<id>/  Administrative staff and board members only.
    DELETE /api/properties/<id>/  Administrative staff and board members only.
    """

    serializer_class = PropertySerializer
    # No PUT: edits are partial, as in the users app.
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [(IsPropertyManager | IsPropertyOwner)()]
        return [IsPropertyManager()]

    def get_queryset(self):
        user = self.request.user
        if is_property_manager(user):
            return list_properties()
        # Everyone else can only ever load their own rows, so someone else's
        # property id is a 404 (the same as a missing one), not a 403.
        return list_properties_owned_by(user_id=user.pk)

    def perform_update(self, serializer):
        prop = serializer.save()
        audit_logger.info(
            "property_updated staff_user_id=%s property_id=%s fields=%s",
            self.request.user.pk,
            prop.pk,
            ",".join(sorted(serializer.validated_data)),
        )

    def perform_destroy(self, instance):
        property_id, address = instance.pk, instance.address
        delete_property(property_id=property_id)
        audit_logger.info(
            "property_deleted staff_user_id=%s property_id=%s address=%s",
            self.request.user.pk,
            property_id,
            address,
        )


class StreetListView(generics.ListAPIView):
    """
    GET /api/properties/streets/  List the community's streets, by name.

    Feeds the street choice on the property form. Administrative staff and board
    members only. Not paginated: the list is short and fixed.
    """

    serializer_class = StreetSerializer
    permission_classes = [IsPropertyManager]
    pagination_class = None

    def get_queryset(self):
        return list_streets()

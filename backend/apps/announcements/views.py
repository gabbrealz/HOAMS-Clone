from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from .permissions import IsAnnouncementManager, visible_access_levels
from .selectors import annotate_engagement, list_announcement_versions, list_announcements
from .serializers import (
    AnnouncementDetailSerializer,
    AnnouncementListSerializer,
    AnnouncementReactSerializer,
    AnnouncementVersionDetailSerializer,
    AnnouncementWriteSerializer,
)
from .services import (
    create_announcement,
    delete_announcement,
    record_view,
    toggle_react,
    update_announcement,
)


class AnnouncementPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200


class VisibleAnnouncementsMixin:
    """Reading is open to everyone; what a person can read depends on who they are.

    Writing is for administrative staff and board members only.
    """

    # JSON for text-only requests, multipart when images are attached.
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_permissions(self):
        if self.request.method in permissions.SAFE_METHODS:
            return [permissions.AllowAny()]
        return [IsAnnouncementManager()]

    def get_queryset(self):
        # An announcement above the viewer's access level is simply not in the
        # queryset, so it is a 404 (the same as a missing id), never a 403 that
        # confirms it exists.
        return annotate_engagement(
            list_announcements(access_levels=visible_access_levels(self.request.user)),
            self.request.user,
        )

    def detail_response(self, announcement, *, status_code=status.HTTP_200_OK):
        data = AnnouncementDetailSerializer(announcement, context=self.get_serializer_context()).data
        return Response(data, status=status_code)


class AnnouncementListCreateView(VisibleAnnouncementsMixin, generics.ListCreateAPIView):
    """
    GET  /api/announcements/  Announcements the viewer's role may see, newest first.
                              Signed-out visitors get public ones only.
    POST /api/announcements/  Create one (administrative staff, board members).
    """

    pagination_class = AnnouncementPagination

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AnnouncementWriteSerializer
        return AnnouncementListSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        announcement = create_announcement(author=request.user, data=serializer.validated_data)
        return self.detail_response(announcement, status_code=status.HTTP_201_CREATED)


class AnnouncementDetailView(VisibleAnnouncementsMixin, generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/announcements/<id>/  Anyone whose role allows its access level. A signed-in
                                     viewer's first open is logged as a view.
    PATCH  /api/announcements/<id>/  Edit (administrative staff, board members).
    DELETE /api/announcements/<id>/  Delete (administrative staff, board members).
    """

    serializer_class = AnnouncementDetailSerializer
    # No PUT: edits are partial, as in the users and properties apps.
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def retrieve(self, request, *args, **kwargs):
        announcement = self.get_object()  # 404 if missing or above the viewer's access level

        # Only a real GET counts: HEAD is routed to this handler too.
        if request.method == "GET" and record_view(announcement=announcement, user=request.user):
            # The annotated count was read before this view was logged.
            announcement.view_count += 1

        return Response(self.get_serializer(announcement).data)

    def partial_update(self, request, *args, **kwargs):
        serializer = AnnouncementWriteSerializer(
            data=request.data, partial=True, context=self.get_serializer_context()
        )
        serializer.is_valid(raise_exception=True)
        announcement = update_announcement(
            announcement_id=kwargs["pk"], editor=request.user, data=serializer.validated_data
        )
        return self.detail_response(announcement)

    def destroy(self, request, *args, **kwargs):
        delete_announcement(announcement_id=kwargs["pk"], actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AnnouncementReactView(generics.GenericAPIView):
    """
    POST /api/announcements/<id>/toggle_react/   {"react": "like" | "love"}
    """

    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser]
    serializer_class = AnnouncementReactSerializer

    def post(self, request, pk):
        # Same rule as reading: one above the user's access level is a 404.
        announcement = get_object_or_404(
            list_announcements(access_levels=visible_access_levels(request.user)), pk=pk
        )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        state = toggle_react(
            announcement=announcement, user=request.user, react=serializer.validated_data["react"]
        )

        data = {"view_count": state["view_count"]}
        if state["react"]:
            data["react"] = state["react"]
        return Response(data)


class AnnouncementVersionListView(generics.ListAPIView):
    """
    GET /api/announcements/<id>/versions/  The saved versions of an announcement, newest edit
                                           first, so the last one is the original. Open to
                                           everyone whose role allows the announcement's
                                           access level.
    """

    permission_classes = [permissions.AllowAny]
    serializer_class = AnnouncementVersionDetailSerializer
    # A plain array like the other short lists: an announcement has a handful of edits.
    pagination_class = None

    def get_queryset(self):
        announcement = get_object_or_404(
            list_announcements(access_levels=visible_access_levels(self.request.user)),
            pk=self.kwargs["pk"],
        )
        return list_announcement_versions(announcement.pk)

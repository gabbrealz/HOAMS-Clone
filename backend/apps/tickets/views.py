from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.common.throttling import TicketAIRerunThrottle, UserThrottle

from .permissions import CanViewTickets, IsTicketManager, IsTicketResident, is_ticket_manager
from .models import TicketCategory
from .selectors import detail_tickets, get_resident_profile, get_ticket_detail, list_categories, list_tickets
from .serializers import (
    TicketCategorySerializer,
    TicketCategoryWriteSerializer,
    TicketDetailSerializer,
    TicketListSerializer,
    TicketSubmitSerializer,
    TicketUpdateWriteSerializer,
)
from .services import create_category, create_ticket, request_ai_analysis, update_category, update_ticket


class TicketPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 200


class TicketViewMixin:
    """Staff and board members see every ticket; a resident sees only their own.

    A ticket outside the viewer's scope is simply not in the queryset, so it is a 404
    (the same as a missing id), never a 403 that confirms it exists.
    """

    # Multipart when files are attached, JSON for text-only requests.
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def resident_scope(self):
        """None for ticket managers (every ticket), otherwise the signed-in resident."""
        user = self.request.user
        return None if is_ticket_manager(user) else user

    def detail_response(self, ticket_id, *, status_code=status.HTTP_200_OK):
        # Re-read through the selector so the timeline and attachments are loaded.
        ticket = get_ticket_detail(ticket_id=ticket_id)
        data = TicketDetailSerializer(ticket, context=self.get_serializer_context()).data
        return Response(data, status=status_code)


class TicketListCreateView(TicketViewMixin, generics.ListCreateAPIView):
    """
    GET  /api/tickets/  Staff and board members: every ticket. Residents: their own.
                        Newest first. Optional filters: status, priority, category.
    POST /api/tickets/  Submit a concern (residents). Multipart when files are attached.
    """

    pagination_class = TicketPagination

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsTicketResident()]
        return [CanViewTickets()]

    def get_serializer_class(self):
        if self.request.method == "POST":
            return TicketSubmitSerializer
        return TicketListSerializer

    def get_queryset(self):
        params = self.request.query_params
        return list_tickets(
            resident_user=self.resident_scope(),
            status=params.get("status"),
            priority=params.get("priority"),
            category=params.get("category"),
        )

    def create(self, request, *args, **kwargs):
        resident = get_resident_profile(user=request.user)
        if resident is None:
            raise PermissionDenied("Your account has no resident profile, so it can't submit tickets.")

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        ticket = create_ticket(resident=resident, data=serializer.validated_data)
        return self.detail_response(ticket.pk, status_code=status.HTTP_201_CREATED)


class CategoryListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/tickets/categories/  Every category by name (administrative staff, board members).
                                   Optional filter: active=true|false.
    POST /api/tickets/categories/  Create one. Not paginated: the list is short.
    """

    permission_classes = [IsTicketManager]
    serializer_class = TicketCategorySerializer
    pagination_class = None
    # JSON only: a form-encoded request cannot tell a missing is_active from False.
    parser_classes = [JSONParser]

    def get_queryset(self):
        active = {"true": True, "false": False}.get(self.request.query_params.get("active", "").lower())
        return list_categories(active=active)

    def create(self, request, *args, **kwargs):
        serializer = TicketCategoryWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        category = create_category(actor=request.user, data=serializer.validated_data)
        return Response(TicketCategorySerializer(category).data, status=status.HTTP_201_CREATED)


class CategoryDetailView(generics.RetrieveUpdateAPIView):
    """
    GET   /api/tickets/categories/<id>/  (administrative staff, board members)
    PATCH /api/tickets/categories/<id>/  Rename, change the description, or (de)activate.
    There is no DELETE: a category is deactivated, so old tickets keep theirs.
    """

    permission_classes = [IsTicketManager]
    serializer_class = TicketCategorySerializer
    queryset = TicketCategory.objects.all()
    parser_classes = [JSONParser]
    http_method_names = ["get", "patch", "head", "options"]

    def partial_update(self, request, *args, **kwargs):
        serializer = TicketCategoryWriteSerializer(
            data=request.data, partial=True, context={"category_id": kwargs["pk"]}
        )
        serializer.is_valid(raise_exception=True)
        category = update_category(category_id=kwargs["pk"], actor=request.user, data=serializer.validated_data)
        return Response(TicketCategorySerializer(category).data)


class TicketDetailView(TicketViewMixin, generics.RetrieveUpdateAPIView):
    """
    GET   /api/tickets/<id>/  Staff and board members: any ticket. Residents: their own.
    PATCH /api/tickets/<id>/  Update (administrative staff, board members).
                              Multipart when files are attached.
    """

    serializer_class = TicketDetailSerializer
    # No PUT: updates are partial, as in the other apps.
    http_method_names = ["get", "patch", "head", "options"]

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsTicketManager()]
        return [CanViewTickets()]

    def get_queryset(self):
        return detail_tickets(resident_user=self.resident_scope())

    def partial_update(self, request, *args, **kwargs):
        serializer = TicketUpdateWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        update_ticket(ticket_id=kwargs["pk"], editor=request.user, data=serializer.validated_data)
        return self.detail_response(kwargs["pk"])


class TicketAIAnalysisView(TicketViewMixin, generics.GenericAPIView):
    """
    POST /api/tickets/<id>/ai-analysis/  Ask the AI to analyse the ticket again (administrative staff,
                                         board members). No body. Answers with the ticket: 202 when a
                                         new analysis was queued, 200 when one was already waiting or
                                         running. 503 while AI analysis is turned off.
    """

    permission_classes = [IsTicketManager]
    serializer_class = TicketDetailSerializer
    # Each request costs Gemini calls: the general per-user limit applies too.
    throttle_classes = [UserThrottle, TicketAIRerunThrottle]

    def post(self, request, pk):
        _, queued = request_ai_analysis(ticket_id=pk, actor=request.user)
        return self.detail_response(pk, status_code=status.HTTP_202_ACCEPTED if queued else status.HTTP_200_OK)

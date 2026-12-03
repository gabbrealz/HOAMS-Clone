import logging

from django.http import FileResponse
from rest_framework import generics, permissions, status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import BaseThrottle
from rest_framework.views import APIView

from apps.common.throttling import ReferenceLookupThrottle, RegistrationSubmitThrottle
from apps.notifications.events import (
    request_registration_decision_email,
    request_registration_reference_email,
)
from apps.registrations.models import RegistrationApplication
from apps.registrations.selectors import get_application, list_applications, list_claimable_properties
from apps.registrations.serializers import (
    ApplicationReceiptSerializer,
    ApplicationSerializer,
    ApplicationSubmitSerializer,
    ClaimablePropertySerializer,
    RejectSerializer,
)
from apps.registrations.services import (
    approve_application,
    reject_application,
    submit_application,
)
from apps.users.permissions import IsBoardMemberRole, IsAdministrativeStaffRole

audit_logger = logging.getLogger("audit")


class ApplicationByReferenceView(APIView):
    """Get application by reference_no. Public endpoint."""
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    throttle_classes = [ReferenceLookupThrottle]

    def get(self, request, reference_no):
        try:
            application = RegistrationApplication.objects.get(reference_no=reference_no)
            serializer = ApplicationReceiptSerializer(application)
            return Response(serializer.data)
        except RegistrationApplication.DoesNotExist:
            raise NotFound("Application not found.") from None


class ClaimableUnitListView(generics.ListAPIView):
    # Public. Exposes only id and unit_number of units that have no owner.
    serializer_class = ClaimablePropertySerializer
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    pagination_class = None

    def get_queryset(self):
        return list_claimable_properties()


class ApplicationSubmitView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [RegistrationSubmitThrottle]

    def post(self, request):
        serializer = ApplicationSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = submit_application(**serializer.validated_data)
        request_registration_reference_email(application.pk, application.email, application.reference_no)
        return Response(
            ApplicationReceiptSerializer(application).data, status=status.HTTP_201_CREATED
        )


class ApplicationListView(generics.ListAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def get_queryset(self):
        return list_applications(status=self.request.query_params.get("status"))


class ApplicationDetailView(generics.RetrieveAPIView):
    serializer_class = ApplicationSerializer
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def get_object(self):
        return get_application(application_id=self.kwargs["pk"])


class ApplicationIdDocumentView(APIView):
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def get(self, request, pk):
        application = get_application(application_id=pk)
        if not application.id_document:
            raise NotFound("No ID document on file.")
        try:
            file = application.id_document.open("rb")
        except FileNotFoundError:
            raise NotFound("No ID document on file.") from None

        audit_logger.info(
            "id_document_access staff_user_id=%s application_id=%s ip=%s",
            request.user.pk,
            application.pk,
            BaseThrottle().get_ident(request),
        )
        response = FileResponse(file)
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"
        return response


class ApplicationApproveView(APIView):
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def post(self, request, pk):
        application = approve_application(application_id=pk, reviewer=request.user)
        request_registration_decision_email(application.pk, application.email, approved=True)
        return Response(ApplicationSerializer(application, context={"request": request}).data)


class ApplicationRejectView(APIView):
    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def post(self, request, pk):
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        application = reject_application(
            application_id=pk,
            reviewer=request.user,
            reason=serializer.validated_data["reason"],
        )
        request_registration_decision_email(
            application.pk,
            application.email,
            approved=False,
            rejection_reason=application.rejection_reason,
        )
        return Response(ApplicationSerializer(application, context={"request": request}).data)

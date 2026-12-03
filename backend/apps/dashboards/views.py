from rest_framework.response import Response
from rest_framework.views import APIView

from apps.tickets.permissions import IsTicketResident
from apps.users.permissions import IsAdministrativeStaffRole, IsBoardMemberRole

from .selectors import get_resident_dashboard, get_staff_dashboard
from .serializers import ResidentDashboardSerializer, StaffDashboardSerializer


class ResidentDashboardView(APIView):
    """
    GET /api/dashboards/resident/  Everything the resident dashboard shows, in one response
                                   (residents only; everything is scoped to the signed-in user).

    assigned_unit         The unit assigned to the resident, or null if none has been assigned yet.
    recent_announcements  The 3 newest announcements the resident may read and has not opened.
    recent_activity       The 10 newest updates on the resident's own tickets, newest first.
    concerns              Every new or pending ticket the resident submitted, newest first.
    """

    permission_classes = [IsTicketResident]

    def get(self, request):
        dashboard = get_resident_dashboard(user=request.user)
        return Response(ResidentDashboardSerializer(dashboard).data)


class StaffDashboardView(APIView):
    """
    GET /api/dashboards/staff/  Everything the staff dashboard shows, in one response
                                (administrative staff and board members only).

    total_residents                 Every resident.
    total_properties                Every property.
    total_ongoing_concerns          Every ongoing concern ticket.
    total_new_concerns              Every new concern ticket.
    total_pending_registrations     Every pending resident registration.
    ongoing_concerns                Up to 5 tickets staff are working on ("pending"), newest first.
    new_concerns                    Up to 5 tickets nobody has picked up yet ("new"), newest first.
    pending_registrations           Up to 5 applications waiting for a decision, newest first.
    recent_activity                 What the signed-in staff member did in the last 14 days, newest first:
                                    ticket updates and resolutions, announcements created or edited.
    """

    permission_classes = [IsAdministrativeStaffRole | IsBoardMemberRole]

    def get(self, request):
        dashboard = get_staff_dashboard(user=request.user)
        return Response(StaffDashboardSerializer(dashboard, context={"request": request}).data)

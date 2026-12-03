from django.utils.text import Truncator
from rest_framework import serializers

from apps.properties.serializers import PropertySerializer
from apps.announcements.models import Announcement
from apps.announcements.serializers import CONTENT_SUMMARY_LENGTH, SignedImageUrlsMixin
from apps.registrations.serializers import ApplicationSerializer
from apps.tickets.models import ConcernTicket, ConcernTicketUpdate, Status
from apps.tickets.serializers import PREVIEW_LENGTH, TicketListSerializer


def description_preview(ticket: ConcernTicket) -> str:
    # Same shortening as the ticket list, so a concern reads the same everywhere.
    return Truncator(" ".join(ticket.description.split())).chars(PREVIEW_LENGTH)


class DashboardAnnouncementSerializer(SignedImageUrlsMixin, serializers.ModelSerializer):
    """An announcement card. No engagement fields: these are, by definition, not opened yet."""

    category_display = serializers.CharField(source="get_category_display", read_only=True)
    content_summary = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = ["id", "title", "category_display", "content_summary", "image_urls", "created_at"]
        read_only_fields = fields

    def get_content_summary(self, obj) -> str:
        """`content` cut at CONTENT_SUMMARY_LENGTH characters, with "..." added if anything was cut."""
        if len(obj.content) <= CONTENT_SUMMARY_LENGTH:
            return obj.content
        return obj.content[:CONTENT_SUMMARY_LENGTH] + "..."


class DashboardActivitySerializer(serializers.ModelSerializer):
    """One ticket update, with just enough of its ticket to say what it was about.

    `status` is the ticket's status once the update was applied.
    """

    ticket_id = serializers.IntegerField(read_only=True)
    ticket_code = serializers.CharField(source="ticket.ticket_code", read_only=True)
    ticket_description_preview = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ConcernTicketUpdate
        fields = [
            "id",
            "ticket_id",
            "ticket_code",
            "ticket_description_preview",
            "status",
            "status_display",
            "created_at",
        ]
        read_only_fields = fields

    def get_ticket_description_preview(self, obj) -> str:
        return description_preview(obj.ticket)


class DashboardConcernSerializer(serializers.ModelSerializer):
    """A row of the concerns table. `priority` is "" until staff triage the ticket.

    The AI's suggestions are never sent: they are for staff.
    """

    description_preview = serializers.SerializerMethodField()
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ConcernTicket
        fields = [
            "id",
            "ticket_code",
            "description_preview",
            "priority",
            "priority_display",
            "status",
            "status_display",
            "created_at",
        ]
        read_only_fields = fields

    def get_description_preview(self, obj) -> str:
        return description_preview(obj)


class ResidentDashboardSerializer(serializers.Serializer):
    assigned_unit = PropertySerializer(read_only=True, allow_null=True)
    recent_announcements = DashboardAnnouncementSerializer(many=True, read_only=True)
    recent_activity = DashboardActivitySerializer(many=True, read_only=True)
    concerns = DashboardConcernSerializer(many=True, read_only=True)


class StaffActivitySerializer(serializers.Serializer):
    """One thing the signed-in staff member did. `ticket` or `announcement` is set, the other is null.

    kind    ticket_updated | ticket_resolved | announcement_created | announcement_edited
    ticket  { id, ticket_code, status, status_display }: the status is the ticket's once the update was applied
    announcement  { id, title }: the title is the current one
    """

    kind = serializers.CharField(read_only=True)
    occurred_at = serializers.DateTimeField(read_only=True)
    ticket = serializers.SerializerMethodField()
    announcement = serializers.SerializerMethodField()

    def get_ticket(self, obj):
        if obj.ticket is None:
            return None
        return {
            "id": obj.ticket.pk,
            "ticket_code": obj.ticket.ticket_code,
            "status": obj.status,
            "status_display": Status(obj.status).label,
        }

    def get_announcement(self, obj):
        if obj.announcement is None:
            return None
        return {"id": obj.announcement.pk, "title": obj.announcement.title}


class StaffDashboardSerializer(serializers.Serializer):
    """Needs `context={"request": request}`: the ticket lists are the same ones the tickets API sends
    staff, and which fields they carry depends on who is asking."""

    total_residents = serializers.IntegerField(read_only=True)
    total_properties = serializers.IntegerField(read_only=True)
    total_ongoing_concerns = serializers.IntegerField(read_only=True)
    total_new_concerns = serializers.IntegerField(read_only=True)
    total_pending_registrations = serializers.IntegerField(read_only=True)
    ongoing_concerns = serializers.SerializerMethodField()
    new_concerns = serializers.SerializerMethodField()
    pending_registrations = ApplicationSerializer(many=True, read_only=True)
    recent_activity = StaffActivitySerializer(many=True, read_only=True)

    # TicketListSerializer decides which fields to hide when it is created, from the request in its
    # context. Declared as a field it would be created before any context exists and always hide
    # the resident, so it is built here, with this serializer's context.
    def get_ongoing_concerns(self, obj):
        return TicketListSerializer(obj.ongoing_concerns, many=True, context=self.context).data

    def get_new_concerns(self, obj):
        return TicketListSerializer(obj.new_concerns, many=True, context=self.context).data

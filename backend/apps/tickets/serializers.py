from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.utils.text import Truncator
from rest_framework import serializers

from .attachments import ALLOWED_ATTACHMENT_EXTENSIONS, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS
from .models import (
    AnalysisStatus,
    ConcernTicket,
    ConcernTicketUpdate,
    Priority,
    Status,
    TicketAIAnalysisChunk,
    TicketAttachments,
    TicketCategory,
)
from .permissions import is_ticket_manager
from .selectors import ai_suggestion_for

MAX_TEXT_LENGTH = 5000  # description and remarks
PREVIEW_LENGTH = 150

# Staff cannot set a ticket back to "new": that is the state a ticket starts in.
UPDATABLE_STATUSES = [choice for choice in Status.choices if choice[0] != Status.NEW]


def display_name(user):
    if user is None:
        return "Deleted User"
    return f"{user.first_name} {user.last_name}".strip()


# ---------------------------------------------------------------- output


class TicketAttachmentSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = TicketAttachments
        fields = ["id", "url", "uploaded_at"]
        read_only_fields = fields

    def get_url(self, obj):
        # A short-lived signed URL for the stored file.
        return obj.file_url.url


class TicketUpdateEntrySerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    attachments = TicketAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = ConcernTicketUpdate
        fields = ["id", "author_name", "remarks", "status", "status_display", "attachments", "created_at"]
        read_only_fields = fields

    def get_author_name(self, obj):
        return display_name(obj.author)


class TicketCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TicketCategory
        fields = ["id", "slug", "name", "description", "is_active", "created_at", "updated_at"]
        read_only_fields = fields


class AIPassageSerializer(serializers.ModelSerializer):
    """A handbook passage the AI relied on. The document is empty if it was re-indexed or deleted since."""

    document_id = serializers.SerializerMethodField()
    document_title = serializers.SerializerMethodField()
    similarity = serializers.SerializerMethodField()

    class Meta:
        model = TicketAIAnalysisChunk
        fields = ["section_ref", "section_title", "document_id", "document_title", "similarity"]
        read_only_fields = fields

    def get_document_id(self, obj):
        return obj.chunk.source_document_id if obj.chunk_id else None

    def get_document_title(self, obj):
        return obj.chunk.source_document.title if obj.chunk_id else ""

    def get_similarity(self, obj):
        return round(obj.similarity, 3)


class BaseTicketSerializer(serializers.ModelSerializer):
    # "" while no category is set, as before categories became editable.
    category = serializers.SerializerMethodField()
    category_display = serializers.SerializerMethodField()
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    resident = serializers.SerializerMethodField()
    assigned_staff_name = serializers.SerializerMethodField()

    # Triage and routing details are for the people who handle tickets. A resident
    # sees their own ticket without them.
    MANAGER_ONLY_FIELDS = ("resident", "assigned_staff", "ai_analysis_summary", "ai_suggestion")

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        request = self.context.get("request")
        if not (request and is_ticket_manager(request.user)):
            for name in self.MANAGER_ONLY_FIELDS:
                self.fields.pop(name, None)

    def get_category(self, obj):
        return obj.category.slug if obj.category_id else ""

    def get_category_display(self, obj):
        return obj.category.name if obj.category_id else ""

    def get_resident(self, obj):
        resident = obj.resident
        if resident is None:
            return None
        user = getattr(resident, "user", None)
        return {
            "id": resident.pk,  # Resident id, not the User id
            "name": display_name(user),
            "email": user.email if user is not None else "",
        }

    def get_assigned_staff_name(self, obj):
        return display_name(obj.assigned_staff) if obj.assigned_staff_id else ""


class TicketListSerializer(BaseTicketSerializer):
    description_preview = serializers.SerializerMethodField()

    class Meta:
        model = ConcernTicket
        fields = [
            "id",
            "ticket_code",
            "description_preview",
            "category",
            "category_display",
            "priority",
            "priority_display",
            "status",
            "status_display",
            "resident",
            "assigned_staff_name",
            "created_at",
            "updated_at",
            "resolved_at",
        ]
        read_only_fields = fields

    def get_description_preview(self, obj):
        return Truncator(" ".join(obj.description.split())).chars(PREVIEW_LENGTH)


class TicketDetailSerializer(BaseTicketSerializer):
    attachments = serializers.SerializerMethodField()
    updates = TicketUpdateEntrySerializer(many=True, read_only=True)
    ai_suggestion = serializers.SerializerMethodField()

    class Meta:
        model = ConcernTicket
        fields = [
            "id",
            "ticket_code",
            "description",
            "ai_analysis_summary",
            "ai_suggestion",
            "category",
            "category_display",
            "priority",
            "priority_display",
            "status",
            "status_display",
            "resident",
            "assigned_staff",
            "assigned_staff_name",
            "attachments",
            "updates",
            "created_at",
            "updated_at",
            "resolved_at",
        ]
        read_only_fields = fields

    def get_attachments(self, obj):
        # Only the files attached at submission; the rest belong to their update.
        return TicketAttachmentSerializer(obj.submission_attachments, many=True).data

    def get_ai_suggestion(self, obj):
        found = ai_suggestion_for(obj)
        state = found.latest.status if found.latest else "none"

        result = None
        if found.result is not None:
            run = found.result
            result = {
                "analyzed_at": serializers.DateTimeField().to_representation(run.finished_at),
                "category": run.suggested_category.slug if run.suggested_category_id else "",
                "category_display": run.suggested_category.name if run.suggested_category_id else "",
                "priority": run.suggested_priority,
                "priority_display": run.get_suggested_priority_display(),
                "summary": run.summary,
                "confidence": run.confidence,
                "no_relevant_section": run.no_relevant_section,
                "passages": AIPassageSerializer(found.passages, many=True).data,
            }

        in_progress = state in (AnalysisStatus.PENDING, AnalysisStatus.RUNNING)
        return {
            "status": state,
            "error_code": found.latest.error_code if found.latest else "",
            "can_rerun": settings.AI_TRIAGE_ENABLED and not in_progress,
            "result": result,
        }


# ----------------------------------------------------------------- input


class AttachmentUploadsSerializer(serializers.Serializer):
    """Shared by submit and update. Accepts JSON, or multipart when files are attached."""

    attachments = serializers.ListField(
        child=serializers.ImageField(
            # ImageField makes Pillow open the file, so a renamed .exe fails here.
            validators=[FileExtensionValidator(ALLOWED_ATTACHMENT_EXTENSIONS)]
        ),
        required=False,
        allow_empty=True,
        max_length=MAX_ATTACHMENTS,
        write_only=True,
    )

    def validate_attachments(self, files):
        for file in files:
            if file.size > MAX_ATTACHMENT_BYTES:
                raise serializers.ValidationError(
                    f"Each attachment must be {MAX_ATTACHMENT_BYTES // (1024 * 1024)} MB or smaller."
                )
        return files


class TicketSubmitSerializer(AttachmentUploadsSerializer):
    description = serializers.CharField(max_length=MAX_TEXT_LENGTH)


class TicketCategoryWriteSerializer(serializers.Serializer):
    """Create (name required) or, with partial=True, edit. The slug cannot be set or changed.

    description  Tells the AI what belongs in the category; the clearer, the better its suggestions.
    is_active    False hides the category from new tickets and from the AI. Nothing is ever deleted.
    """

    name = serializers.CharField(max_length=TicketCategory._meta.get_field("name").max_length)
    description = serializers.CharField(required=False, allow_blank=True, max_length=1000)
    is_active = serializers.BooleanField(required=False)

    def validate_name(self, value):
        clash = TicketCategory.objects.filter(name__iexact=value)
        if self.context.get("category_id"):
            clash = clash.exclude(pk=self.context["category_id"])
        if clash.exists():
            raise serializers.ValidationError("A category with this name already exists.")
        return value

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide at least one change.")
        return attrs


class TicketUpdateWriteSerializer(AttachmentUploadsSerializer):
    """Everything is optional, but an update must change something.

    remarks      Note for the timeline (the resolution remarks, when resolving).
    status       pending, resolved or closed. Without it, a new ticket becomes pending.
    category     Triage correction.
    priority     Triage correction.
    attachments  Files for this update, e.g. photos of the fix.
    """

    remarks = serializers.CharField(required=False, allow_blank=True, max_length=MAX_TEXT_LENGTH)
    status = serializers.ChoiceField(choices=UPDATABLE_STATUSES, required=False)
    category = serializers.SlugRelatedField(
        slug_field="slug",
        queryset=TicketCategory.objects.filter(is_active=True),
        required=False,
        error_messages={"does_not_exist": "Unknown or inactive category."},
    )
    priority = serializers.ChoiceField(choices=Priority.choices, required=False)

    def validate(self, attrs):
        remarks = attrs.get("remarks", "")

        if attrs.get("status") == Status.RESOLVED and not remarks:
            raise serializers.ValidationError(
                {"remarks": "Resolution remarks are required to mark a ticket as resolved."}
            )

        has_change = remarks or any(attrs.get(name) for name in ("status", "category", "priority", "attachments"))
        if not has_change:
            raise serializers.ValidationError("Provide at least one change.")
        return attrs

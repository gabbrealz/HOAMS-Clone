from django.core.validators import FileExtensionValidator
from rest_framework import serializers

from .images import ALLOWED_IMAGE_EXTENSIONS, MAX_IMAGE_BYTES, MAX_IMAGES, image_url
from .models import Announcement, AnnouncementVersion, AnnouncementView, ReactType
from .permissions import is_announcement_manager

# Length of `content_summary` in list items, before the "..." is added.
CONTENT_SUMMARY_LENGTH = 300


def display_name(user):
    # User has no get_full_name(), so the old calls raised AttributeError (a 500).
    if user is None:
        return "Deleted User"
    return f"{user.first_name} {user.last_name}".strip()


class SignedImageUrlsMixin(serializers.Serializer):
    """`image_urls` holds storage keys; the API returns short-lived signed URLs."""

    image_urls = serializers.SerializerMethodField()

    def get_image_urls(self, obj):
        return [image_url(key) for key in obj.image_urls]


# ---------------------------------------------------------------- output


class EngagementMixin(serializers.Serializer):
    """`view_count: int` and `react?: ReactType`.

    `react` is the requesting user's own reaction. It is left out of the response
    (not null) when they have not reacted or are not signed in.

    Reads the `view_count` / `react` annotations from `annotate_engagement` when the
    queryset has them (lists, GET detail); otherwise (the instance returned right after
    a create or edit) falls back to a query.
    """

    view_count = serializers.SerializerMethodField()
    react = serializers.SerializerMethodField()

    def get_view_count(self, obj) -> int:
        count = getattr(obj, "view_count", None)
        if count is None:
            count = AnnouncementView.objects.filter(announcement=obj).count()
        return count

    def get_react(self, obj) -> ReactType | None:
        request = self.context.get("request")
        user = request.user if request else None
        if not (user and user.is_authenticated):
            return None
        if hasattr(obj, "react"):
            return obj.react
        return (
            AnnouncementView.objects.filter(announcement=obj, user=user)
            .values_list("react_type", flat=True)
            .first()
        )

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if data.get("react") is None:
            data.pop("react", None)
        return data


class BaseAnnouncementSerializer(SignedImageUrlsMixin, EngagementMixin, serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        # access_level is only shown to the people who manage announcements
        # (staff and board members, not user administrators).
        request = self.context.get("request")
        if not (request and is_announcement_manager(request.user)):
            self.fields.pop("access_level", None)

    def get_created_by_name(self, obj):
        return display_name(obj.created_by)


class AnnouncementListSerializer(BaseAnnouncementSerializer):
    content_summary = serializers.SerializerMethodField()

    class Meta:
        model = Announcement
        fields = [
            "id",
            "title",
            "content_summary",
            "category_display",
            "priority_display",
            "image_urls",
            "access_level",
            "created_by_name",
            "view_count",
            "react",
            "updated_at",
        ]
        read_only_fields = fields

    def get_content_summary(self, obj) -> str:
        """`content` cut at CONTENT_SUMMARY_LENGTH characters, with "..." added if anything was cut."""
        if len(obj.content) <= CONTENT_SUMMARY_LENGTH:
            return obj.content
        return obj.content[:CONTENT_SUMMARY_LENGTH] + "..."


class AnnouncementDetailSerializer(BaseAnnouncementSerializer):
    class Meta:
        model = Announcement
        fields = [
            "id",
            "title",
            "content",
            "category",
            "category_display",
            "priority",
            "priority_display",
            "image_urls",
            "access_level",
            "created_by_name",
            "view_count",
            "react",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


# ----------------------------------------------------------------- input


class AnnouncementReactSerializer(serializers.Serializer):
    """Input for toggle_react: the reaction to set, or to remove if the user already has it."""

    react = serializers.ChoiceField(choices=ReactType.choices)


class AnnouncementWriteSerializer(serializers.ModelSerializer):
    """Create and edit input. Accepts JSON, or multipart when images are attached.

    images        New files, added to the announcement's existing images.
    clear_images  Remove every existing image first (so images + clear_images replaces them).
    """

    images = serializers.ListField(
        child=serializers.ImageField(
            # ImageField makes Pillow open the file, so a renamed .exe fails here.
            validators=[FileExtensionValidator(ALLOWED_IMAGE_EXTENSIONS)]
        ),
        required=False,
        allow_empty=True,
        max_length=MAX_IMAGES,
        write_only=True,
    )
    clear_images = serializers.BooleanField(required=False, write_only=True)

    class Meta:
        model = Announcement
        fields = ["title", "content", "category", "priority", "access_level", "images", "clear_images"]

    def validate_images(self, files):
        for file in files:
            if file.size > MAX_IMAGE_BYTES:
                raise serializers.ValidationError(
                    f"Each image must be {MAX_IMAGE_BYTES // (1024 * 1024)} MB or smaller."
                )
        return files


# -------------------------------------------------------------- versions
# Served by GET /api/announcements/<id>/versions/ (AnnouncementVersionDetailSerializer).
# A version is the announcement as it was *before* an edit, so edited_at / edited_by_name
# describe the edit that replaced it. AnnouncementVersionListSerializer (no content) is
# not used by an endpoint yet.


class BaseAnnouncementVersionSerializer(SignedImageUrlsMixin, serializers.ModelSerializer):
    edited_by_name = serializers.SerializerMethodField()
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    priority_display = serializers.CharField(source="get_priority_display", read_only=True)

    def get_edited_by_name(self, obj):
        return display_name(obj.edited_by)


class AnnouncementVersionListSerializer(BaseAnnouncementVersionSerializer):
    class Meta:
        model = AnnouncementVersion
        fields = [
            "id",
            "title",
            "category_display",
            "priority_display",
            "image_urls",
            "edited_by_name",
            "edited_at",
        ]
        read_only_fields = fields


class AnnouncementVersionDetailSerializer(BaseAnnouncementVersionSerializer):
    class Meta:
        model = AnnouncementVersion
        fields = [
            "id",
            "title",
            "content",
            "category",
            "category_display",
            "priority",
            "priority_display",
            "image_urls",
            "edited_by",
            "edited_by_name",
            "edited_at",
        ]
        read_only_fields = fields

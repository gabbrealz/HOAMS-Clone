from django.core.validators import FileExtensionValidator
from rest_framework import serializers

from . import files
from .models import Category, Document

TITLE_MAX_LENGTH = 200
DESCRIPTION_MAX_LENGTH = 5000


def display_name(user):
    if user is None:
        return "Deleted User"
    return f"{user.first_name} {user.last_name}".strip()


# ---------------------------------------------------------------- output


class BaseDocumentSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    uploaded_by_name = serializers.SerializerMethodField()

    def get_uploaded_by_name(self, obj):
        return display_name(obj.uploaded_by)


class DocumentListSerializer(BaseDocumentSerializer):
    # No file link here: signed links expire after a few minutes, so a list full of them
    # would go stale while the page is open. Open the document to get one.
    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "description",
            "category",
            "category_display",
            "uploaded_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class DocumentDetailSerializer(BaseDocumentSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "description",
            "category",
            "category_display",
            "file_url",
            "uploaded_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_file_url(self, obj) -> str:
        """A short-lived signed link to the stored file, for preview or download."""
        return files.signed_url(obj.file_url)


# ----------------------------------------------------------------- input


class DocumentFilterSerializer(serializers.Serializer):
    """Query parameters of the list endpoint."""

    category = serializers.ChoiceField(choices=Category.choices, required=False)
    search = serializers.CharField(required=False, allow_blank=True, max_length=100)


class DocumentWriteSerializer(serializers.ModelSerializer):
    """Create and edit input. Send multipart when a file is attached, JSON otherwise.

    file  Required when creating. On an edit, replaces the stored file.
    """

    title = serializers.CharField(max_length=TITLE_MAX_LENGTH)
    description = serializers.CharField(max_length=DESCRIPTION_MAX_LENGTH, required=False, allow_blank=True)
    file = serializers.FileField(
        write_only=True,
        required=False,
        validators=[FileExtensionValidator(files.ALLOWED_EXTENSIONS)],
    )

    class Meta:
        model = Document
        fields = ["title", "description", "category", "file"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if not self.partial:
            self.fields["file"].required = True

    def validate_file(self, file):
        if file.size > files.MAX_FILE_BYTES:
            raise serializers.ValidationError(
                f"The file must be {files.MAX_FILE_BYTES // (1024 * 1024)} MB or smaller."
            )
        # The extension and content type come from the client; check the file itself.
        header = file.read(len(files.PDF_SIGNATURE))
        file.seek(0)
        if header != files.PDF_SIGNATURE:
            raise serializers.ValidationError("The file is not a valid PDF.")
        return file

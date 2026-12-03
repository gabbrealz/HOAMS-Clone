import datetime
import uuid
from pathlib import Path

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower

from apps.common.constraints import personal_info_constraints
from apps.common.storage import get_file_storage, id_document_upload_to
from apps.common.validators import MIDDLE_INITIAL_MAX_LENGTH, NAME_MAX_LENGTH, PHONE_MAX_LENGTH


def generate_reference_no() -> str:
    """Generate reference number in format: MVA-{year}-{8 character random code}"""
    year = datetime.date.today().year
    random_code = uuid.uuid4().hex[:8].upper()
    return f"MVA-{year}-{random_code}"


class ApplicationStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class RegistrationApplication(models.Model):
    reference_no = models.CharField(
        max_length=20,
        unique=True,
        editable=False,
        default=generate_reference_no,
        help_text="Reference number in format: MVA-{year}-{8 char random code}"
    )
    first_name = models.CharField(max_length=NAME_MAX_LENGTH)
    last_name = models.CharField(max_length=NAME_MAX_LENGTH)
    middle_initial = models.CharField(max_length=MIDDLE_INITIAL_MAX_LENGTH, blank=True)
    email = models.EmailField()
    phone = models.CharField(max_length=PHONE_MAX_LENGTH, blank=True)
    password = models.CharField(max_length=255)

    unit = models.ForeignKey("properties.Property", null=True, blank=True, on_delete=models.SET_NULL, related_name="registration_applications")
    id_document = models.ImageField(upload_to=id_document_upload_to, storage=get_file_storage, max_length=500)

    status = models.CharField(max_length=20, choices=ApplicationStatus.choices, default=ApplicationStatus.PENDING)
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        db_table = "registration_applications"
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                condition=Q(status="pending"),
                name="uniq_pending_application_per_email",
            ),
            *personal_info_constraints(),
        ]

    def __str__(self):
        return f"{self.email} ({self.status})"

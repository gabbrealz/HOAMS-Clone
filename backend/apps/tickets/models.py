from django.db import models
from django.db.models.functions import Lower
from django.core.validators import MinLengthValidator
from django.utils import timezone

from apps.common.validators import validate_number_only
from apps.common.storage import get_file_storage, ticket_attachment_upload_to


class TicketCategory(models.Model):
    """A kind of concern, defined by staff. Tickets and AI suggestions point at one.

    The AI may only suggest an active category and reads its description to decide, so a clear
    description is what makes suggestions good. Categories are deactivated, never deleted, so an
    old ticket keeps its category. The slug is the stable key in the API: it is made from the name
    when the category is created and never changes, which makes renaming safe.
    """

    slug = models.SlugField(max_length=40, unique=True, editable=False)
    name = models.CharField(max_length=60)
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ticket_categories"
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(Lower("name"), name="ticket_category_unique_name"),
        ]

    def __str__(self):
        return self.name


class Priority(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"


class Status(models.TextChoices):
    NEW = "new", "New"
    PENDING = "pending", "Pending"
    RESOLVED = "resolved", "Resolved"
    CLOSED = "closed", "Closed"


class AnalysisStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    RUNNING = "running", "Running"
    SUCCEEDED = "succeeded", "Succeeded"
    FAILED = "failed", "Failed"
    SKIPPED = "skipped", "Skipped"  # AI analysis switched off when the ticket was submitted


class Confidence(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"


class ConcernTicket(models.Model):
    ticket_code = models.CharField(
        max_length=30,
        validators=[MinLengthValidator(30)],
        unique=True,
        null=False,
        blank=False
    )
    resident = models.ForeignKey(
        "residents.Resident",
        null=True,
        blank=False,
        on_delete=models.SET_NULL
    )
    description = models.TextField(null=False, blank=False)
    # Set by staff only. The AI's suggestions live in the ai_* fields and are never copied here.
    category = models.ForeignKey(
        "tickets.TicketCategory", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    priority = models.CharField(max_length=10, choices=Priority.choices, blank=True, default="")

    ai_analysis_summary = models.TextField(blank=True, default="")
    ai_suggested_category = models.ForeignKey(
        "tickets.TicketCategory", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    ai_suggested_priority = models.CharField(max_length=10, choices=Priority.choices, blank=True, default="")
    
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        null=False,
        default=Status.NEW
    )
    assigned_staff = models.ForeignKey(
        "users.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "concern_tickets"

    def __str__(self):
        return self.ticket_code


class ConcernTicketUpdate(models.Model):
    """One entry in a ticket's timeline: staff remarks and/or a status change."""

    ticket = models.ForeignKey(
        "tickets.ConcernTicket",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
        related_name="updates"
    )
    author = models.ForeignKey(
        "users.User",
        null=True,
        blank=False,
        on_delete=models.SET_NULL
    )
    remarks = models.TextField(null=False, blank=True)
    status = models.CharField(
        max_length=10,
        choices=Status.choices,
        null=False,
        default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "concern_ticket_updates"


class TicketAttachments(models.Model):
    ticket = models.ForeignKey(
        "tickets.ConcernTicket",
        blank=False,
        on_delete=models.CASCADE,
        related_name="attachments"
    )
    update = models.ForeignKey(
        "tickets.ConcernTicketUpdate",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="attachments"
    )
    file_url = models.ImageField(upload_to=ticket_attachment_upload_to, storage=get_file_storage, max_length=500)
    uploaded_at = models.DateTimeField(auto_now_add=True)


class TicketAIAnalysis(models.Model):
    """One AI analysis run for a ticket. A row doubles as the job the worker picks up.

    The ticket's own `ai_*` columns hold the latest successful result for quick reads; this
    table keeps every run, including failures, with what was used to produce it.
    """

    ticket = models.ForeignKey(
        "tickets.ConcernTicket",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
        related_name="ai_analyses"
    )
    status = models.CharField(max_length=10, choices=AnalysisStatus.choices, default=AnalysisStatus.PENDING)
    attempts = models.PositiveSmallIntegerField(default=0)
    # Earliest time the worker may pick this up. Pushed back after a failed attempt (backoff).
    run_after = models.DateTimeField(default=timezone.now)
    # Short stable code from apps.ai.exceptions (e.g. "http_429", "blocked"). Never message text.
    error_code = models.CharField(max_length=40, blank=True, default="")
    # Null for the automatic run on submission; the staff member for a manual re-run.
    requested_by = models.ForeignKey(
        "users.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+"
    )

    # Result
    suggested_category = models.ForeignKey(
        "tickets.TicketCategory", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    suggested_priority = models.CharField(max_length=10, choices=Priority.choices, blank=True, default="")
    summary = models.TextField(blank=True, default="")
    confidence = models.CharField(max_length=10, choices=Confidence.choices, blank=True, default="")
    # True when nothing retrieved applied, so the model was not forced to cite a section.
    no_relevant_section = models.BooleanField(default=False)

    # Provenance, so a result can be explained or reproduced later
    generation_model = models.CharField(max_length=100, blank=True, default="")
    embedding_model = models.CharField(max_length=100, blank=True, default="")
    prompt_tokens = models.PositiveIntegerField(null=True, blank=True)
    completion_tokens = models.PositiveIntegerField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "ticket_ai_analyses"
        ordering = ["-created_at", "-id"]
        indexes = [
            # The worker's query: oldest due pending job.
            models.Index(fields=["status", "run_after"], name="ai_analysis_queue_idx"),
        ]
        constraints = [
            # At most one waiting or running analysis per ticket, so a double-click on
            # "re-run" or a race with the automatic run cannot queue duplicates.
            models.UniqueConstraint(
                fields=["ticket"],
                condition=models.Q(status__in=[AnalysisStatus.PENDING, AnalysisStatus.RUNNING]),
                name="ai_analysis_one_active_per_ticket",
            ),
        ]


class TicketAIAnalysisChunk(models.Model):
    """A handbook passage that was retrieved for an analysis run, and whether the model cited it."""

    analysis = models.ForeignKey(
        "tickets.TicketAIAnalysis",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
        related_name="retrieved_chunks"
    )
    # Null if the passage was later replaced by a re-ingestion; the snapshot below survives.
    chunk = models.ForeignKey(
        "documents.DocumentChunk",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+"
    )
    section_ref = models.CharField(max_length=200, blank=True, default="")
    section_title = models.TextField(blank=True, default="")
    rank = models.PositiveSmallIntegerField()  # 1 = most similar
    similarity = models.FloatField()  # cosine similarity, higher is closer
    was_cited = models.BooleanField(default=False)

    class Meta:
        db_table = "ticket_ai_analysis_chunks"
        ordering = ["rank"]
        constraints = [
            models.UniqueConstraint(fields=["analysis", "rank"], name="ai_analysis_chunk_unique_rank"),
        ]

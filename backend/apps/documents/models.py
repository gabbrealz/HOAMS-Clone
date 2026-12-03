from django.db import models
from django.utils import timezone
from pgvector.django import VectorField, HnswIndex


class Category(models.TextChoices):
    RULES_AND_REGULATIONS = "rules_and_regulations", "Rules and Regulations"
    HANDBOOK = "handbook", "Handbook"
    PROCESS = "process", "Process"


# Only these are searched by the AI. Process guides are stored and shown, but never indexed.
INDEXED_CATEGORIES = frozenset({Category.RULES_AND_REGULATIONS, Category.HANDBOOK})


class Document(models.Model):
    title = models.TextField(null=False, blank=False)
    description = models.TextField()
    # 32, not 16: "rules_and_regulations" is 21 characters and would not fit in 16.
    category = models.CharField(max_length=32, choices=Category.choices, null=False, blank=False)
    file_url = models.TextField(null=False, blank=False)
    uploaded_by = models.ForeignKey(
        "users.User",
        null=True,
        blank=False,
        on_delete=models.SET_NULL
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "documents"


class DocumentChunk(models.Model):
    """One searchable passage (a section, or part of one) of an HOA document.

    Any document can be indexed, not only bylaws: the handbook mixes bylaws with other rules
    and procedures, and all of it is searched together. Rows are rebuilt from the source
    document by the ingestion step: re-ingesting a document replaces all of its chunks, so
    nothing here is edited by hand.
    """

    section_title = models.TextField(null=False, blank=False)
    # How the passage is cited to staff, e.g. "Article IV, Section 2".
    section_ref = models.CharField(max_length=200, blank=True, default="")
    content = models.TextField(null=False, blank=False)
    # Position within the source document, so passages can be shown in reading order.
    chunk_index = models.PositiveIntegerField()
    # SHA-256 of the text that was embedded, to tell whether a passage changed.
    content_hash = models.CharField(max_length=64)
    embedding_model = models.CharField(max_length=100)
    embedding = VectorField(dimensions=768)
    source_document = models.ForeignKey(
        "documents.Document",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
        related_name="chunks"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "document_chunks"
        indexes = [
            HnswIndex(
                fields=["embedding"],
                name="chunk_embedding_hnsw_idx",
                m=16,
                ef_construction=64,
                opclasses=["vector_cosine_ops"],
            )
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["source_document", "chunk_index"],
                name="chunk_unique_index_per_document",
            )
        ]

    def __str__(self):
        return self.section_ref or self.section_title[:60]


class IndexStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    RUNNING = "running", "Running"
    SUCCEEDED = "succeeded", "Succeeded"
    FAILED = "failed", "Failed"


class DocumentIndexRun(models.Model):
    """One attempt to make a document searchable. A row doubles as the job the worker picks up.

    Created whenever a document is uploaded or its file is replaced. The worker reads the file,
    finds its structure, splits it into chunks, embeds them and swaps them in for the document's
    previous chunks. The row keeps the outcome, so staff can see whether a document is searchable
    and why not.
    """

    document = models.ForeignKey(
        "documents.Document",
        null=False,
        blank=False,
        on_delete=models.CASCADE,
        related_name="index_runs"
    )
    status = models.CharField(max_length=10, choices=IndexStatus.choices, default=IndexStatus.PENDING)
    attempts = models.PositiveSmallIntegerField(default=0)
    run_after = models.DateTimeField(default=timezone.now)
    # Short stable code (e.g. "no_text", "unsupported_format", "http_429"). Never message text.
    error_code = models.CharField(max_length=40, blank=True, default="")
    # Null when queued by the system; the staff member for a manual re-index.
    requested_by = models.ForeignKey(
        "users.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+"
    )

    # Result
    chunk_count = models.PositiveIntegerField(null=True, blank=True)
    embedding_model = models.CharField(max_length=100, blank=True, default="")
    # How structure was found: "typography" or "typography+ai".
    structure_method = models.CharField(max_length=30, blank=True, default="")
    # Counts from reading the file (pages, headings, paragraphs...), for diagnosing odd results.
    stats = models.JSONField(default=dict, blank=True)
    # Human-readable notes about a run that succeeded but may be poor, e.g. "No headings detected".
    warnings = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    started_at = models.DateTimeField(null=True, blank=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "document_index_runs"
        ordering = ["-created_at", "-id"]
        indexes = [
            # The worker's query: oldest due pending job.
            models.Index(fields=["status", "run_after"], name="index_run_queue_idx"),
        ]
        constraints = [
            # One waiting run per document: re-uploading twice before the worker gets there
            # queues one run, not two. A run may still queue behind one that is running, so a
            # file replaced mid-index is indexed again afterwards.
            models.UniqueConstraint(
                fields=["document"],
                condition=models.Q(status=IndexStatus.PENDING),
                name="index_run_one_pending_per_doc",
            ),
        ]

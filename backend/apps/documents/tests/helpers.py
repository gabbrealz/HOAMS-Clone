from datetime import timedelta

from django.utils import timezone

from apps.documents.indexing import _Outcome
from apps.documents.models import Category, Document, DocumentIndexRun


def make_document(title="Handbook") -> Document:
    return Document.objects.create(
        title=title, description="", category=Category.HANDBOOK, file_url="documents/test.pdf"
    )


def outcome(chunks=5) -> _Outcome:
    return _Outcome(
        chunk_count=chunks,
        embedding_model="test-model",
        structure_method="typography",
        stats={},
        warnings=[],
    )


def make_old(run_id: int, *, run_after=None, started_at=None, minutes=10) -> None:
    """Move a run's timestamps into the past without going through the code under test."""
    past = timezone.now() - timedelta(minutes=minutes)
    changes = {}
    if run_after is not False:
        changes["run_after"] = run_after or past
    if started_at is not None:
        changes["started_at"] = started_at
    DocumentIndexRun.objects.filter(pk=run_id).update(**changes)

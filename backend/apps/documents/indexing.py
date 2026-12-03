"""
Make an uploaded document searchable.

One run (see DocumentIndexRun) does: read the file, read its structure, split it into chunks,
embed them, and swap them in for the document's previous chunks.

This is the production path, and it assumes nothing about a document's wording or layout.
Structure comes from typography (pdf_blocks) and, if enabled, from Gemini (structure). If both
find nothing, the document is still indexed in paragraph-sized passages, with weaker labels.

How it is used:

    enqueue_index(document)   from the upload and replace-file code, once the file is stored
    process_index_runs        the worker command, which claims and processes queued runs

Two properties worth knowing:

* The old chunks stay searchable until the new ones are ready, then are swapped in one
  transaction (see ingestion.py), so replacing a file never leaves the document unsearchable.
* If a run fails, the document keeps whatever chunks it had. The run records why.
* A run has a time budget (INDEXING_RUN_BUDGET_SECONDS). Going over it fails the run as retryable,
  so one slow run cannot hold a worker, or a web request, for ever.
"""

from __future__ import annotations

import logging
import statistics
import time
from dataclasses import dataclass, replace
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.ai.client import get_client
from apps.ai.exceptions import AIError
from apps.common.storage import get_file_storage

from .chunking import chunk_blocks
from .ingestion import TimeBudgetExceeded, ingest_chunks
from .models import INDEXED_CATEGORIES, Document, DocumentIndexRun, IndexStatus
from .pdf_blocks import NoTextError, PdfStats, extract_blocks
from .structure import StructureReport, refine_structure

logger = logging.getLogger(__name__)

MAX_FILE_BYTES = 50 * 1024 * 1024
# A run "running" for longer has lost its worker. Keep this above the largest allowed
# INDEXING_RUN_BUDGET_SECONDS (10 minutes), so a slow but healthy run is never taken over.
STUCK_AFTER = timedelta(minutes=12)
BACKOFF_BASE_SECONDS = 30
MAX_BACKOFF_SECONDS = 900
STRUCTURE_BUDGET_SHARE = 0.4  # structure detection is optional, embedding is not: keep most of the budget for it


class IndexingError(Exception):
    """A failure specific to this document. `code` is stored on the run; `retryable` says whether trying again can help."""

    def __init__(self, code: str, message: str = "", *, retryable: bool = False):
        super().__init__(message or code)
        self.code = code
        self.retryable = retryable


@dataclass(frozen=True)
class _Outcome:
    chunk_count: int
    embedding_model: str
    structure_method: str
    stats: dict
    warnings: list[str]


# ------------------------------------------------------------------ the queue


def enqueue_index(document: Document, *, requested_by=None) -> DocumentIndexRun:
    """Queue indexing for a document.

    Call this after the file is stored, inside the same transaction that saves the document row,
    so the worker never sees a run for a file that was rolled back. If a run is already waiting
    for this document it is returned instead of queueing a second: it reads the file when it
    runs, so it will pick up the latest one.
    """
    for _ in range(2):
        try:
            with transaction.atomic():
                return DocumentIndexRun.objects.create(document=document, requested_by=requested_by)
        except IntegrityError:
            waiting = DocumentIndexRun.objects.filter(document=document, status=IndexStatus.PENDING).first()
            if waiting is not None:
                return waiting
    raise RuntimeError("Could not queue an index run.")


def claim_next_run(now=None) -> DocumentIndexRun | None:
    """Take the oldest due run for the worker, or None. Safe with several workers running."""
    return _claim(now)


def claim_run(run_id: int, now=None) -> DocumentIndexRun | None:
    """Take one specific run, under the same rules, or None if it cannot be taken now.

    None means it is already running or finished, not yet due, waiting behind a running run of
    the same document, or gone because its document was deleted.
    """
    return _claim(now, run_id=run_id)


def _claim(now, run_id: int | None = None) -> DocumentIndexRun | None:
    now = now or timezone.now()
    with transaction.atomic():
        candidates = (
            DocumentIndexRun.objects.select_for_update(skip_locked=True, of=("self",))
            .select_related("document")
            .filter(status=IndexStatus.PENDING, run_after__lte=now)
            # Never index one document twice at once: a newer run waits for the running one.
            .exclude(document__index_runs__status=IndexStatus.RUNNING)
        )
        if run_id is not None:
            candidates = candidates.filter(pk=run_id)
        run = candidates.order_by("run_after", "id").first()
        if run is None:
            return None
        run.status = IndexStatus.RUNNING
        run.attempts += 1
        run.started_at = now
        run.finished_at = None
        run.error_code = ""
        run.save(update_fields=["status", "attempts", "started_at", "finished_at", "error_code", "updated_at"])
        return run


def reclaim_stuck_runs(now=None) -> int:
    """Recover runs whose worker died mid-run (a deploy or crash). Returns how many were touched."""
    now = now or timezone.now()
    touched = 0
    for run in DocumentIndexRun.objects.filter(status=IndexStatus.RUNNING, started_at__lt=now - STUCK_AFTER):
        touched += 1
        _requeue_stuck(run, now)
    return touched


RETRY_RECLAIM_MIN_AGE = timedelta(seconds=60)


def reclaim_run(run_id: int, *, min_age: timedelta = RETRY_RECLAIM_MIN_AGE, now=None) -> bool:
    """Take back one run that is marked running but whose worker is known to be gone.

    For a caller that is retrying after its own earlier attempt died (a deploy or restart), so it
    does not have to wait for STUCK_AFTER. `min_age` guards against taking a run that has only
    just started. Returns True if the run was put back in the queue (or failed, if it is out of
    attempts).
    """
    now = now or timezone.now()
    with transaction.atomic():
        run = (
            DocumentIndexRun.objects.select_for_update(skip_locked=True)
            .filter(pk=run_id, status=IndexStatus.RUNNING, started_at__lt=now - min_age)
            .first()
        )
        if run is None:
            return False
        _requeue_stuck(run, now)
    return True


SWEEP_GRACE = timedelta(minutes=5)


def orphaned_run_ids(*, grace: timedelta = SWEEP_GRACE, limit: int = 50, now=None) -> list[int]:
    """Queued runs that are due but have waited longer than `grace`: no function is working on them.

    A run is normally claimed seconds after it is due. One that is not lost its event (Inngest
    was unreachable, or the function gave up). Runs behind a running run of the same document
    are left out, because they are waiting their turn.
    """
    now = now or timezone.now()
    return list(
        DocumentIndexRun.objects.filter(status=IndexStatus.PENDING, run_after__lte=now - grace)
        .exclude(document__index_runs__status=IndexStatus.RUNNING)
        .order_by("run_after", "id")
        .values_list("pk", flat=True)[:limit]
    )


def fail_run(run_id: int, code: str, now=None) -> bool:
    """Mark an unfinished run failed, for a caller that has given up on it. False if it is finished or gone."""
    with transaction.atomic():
        run = (
            DocumentIndexRun.objects.select_for_update()
            .filter(pk=run_id, status__in=[IndexStatus.PENDING, IndexStatus.RUNNING])
            .first()
        )
        if run is None:
            return False
        _finish_failed(run, code, now or timezone.now())
    return True


def _requeue_stuck(run: DocumentIndexRun, now) -> None:
    if run.attempts >= settings.AI_MAX_ATTEMPTS:
        _finish_failed(run, "stuck", now)
        return
    run.status = IndexStatus.PENDING
    run.run_after = now
    try:
        with transaction.atomic():
            run.save()
    except IntegrityError:
        _finish_failed(run, "superseded", now)  # a newer run is already waiting for this document


# ------------------------------------------------------------------ one run


def process_run(run: DocumentIndexRun, *, client=None) -> DocumentIndexRun:
    """Do the work for a claimed run and record the outcome. Failures are recorded, not raised.

    If the document is deleted while this runs, its runs are deleted with it. Nothing is
    recorded then, and the run is returned as it was.
    """
    try:
        return _process(run, client)
    except IntegrityError:
        # Saving the outcome of a run whose row went with its document.
        if _document_gone(run):
            logger.info("Index run %s abandoned: document %s was deleted", run.pk, run.document_id)
            return run
        raise


def _process(run: DocumentIndexRun, client) -> DocumentIndexRun:
    try:
        outcome = _index(run.document, client)
    except IndexingError as exc:
        return _fail(run, exc.code, retry=exc.retryable)
    except AIError as exc:
        return _fail(run, exc.code, retry=exc.retryable)
    except Exception:
        logger.exception("Index run %s failed unexpectedly", run.pk)
        return _fail(run, "internal_error", retry=False)

    run.status = IndexStatus.SUCCEEDED
    run.error_code = ""
    run.chunk_count = outcome.chunk_count
    run.embedding_model = outcome.embedding_model
    run.structure_method = outcome.structure_method
    run.stats = outcome.stats
    run.warnings = outcome.warnings
    run.finished_at = timezone.now()
    run.save()
    logger.info(
        "Index run %s succeeded: document=%s chunks=%s structure=%s warnings=%s",
        run.pk, run.document_id, outcome.chunk_count, outcome.structure_method, len(outcome.warnings),
    )
    return run


def _index(document: Document, client) -> _Outcome:
    if document.category not in INDEXED_CATEGORIES:
        raise IndexingError("not_indexed", "Documents of this category are not indexed.")
    client = client or get_client()
    started = time.monotonic()
    deadline = started + settings.INDEXING_RUN_BUDGET_SECONDS
    data = _read_file(document)

    try:
        blocks, pdf_stats = extract_blocks(data)
    except NoTextError as exc:
        raise IndexingError("no_text", str(exc)) from exc
    except Exception as exc:
        logger.warning("Could not read the PDF for document %s", document.pk, exc_info=True)
        raise IndexingError("unreadable_pdf", "The file could not be read as a PDF.") from exc

    read_done = time.monotonic()
    _check_budget(deadline, "reading")
    report = StructureReport()
    if settings.INDEXING_AI_STRUCTURE_ENABLED:
        structure_deadline = min(deadline, time.monotonic() + STRUCTURE_BUDGET_SHARE * settings.INDEXING_RUN_BUDGET_SECONDS)
        blocks, report = refine_structure(blocks, client, deadline=structure_deadline)
        _check_budget(deadline, "structure")
    structure_done = time.monotonic()

    # Text before the first heading is labelled with the document's own title.
    chunks, garbled = _drop_garbled(chunk_blocks(blocks))
    if not chunks:
        raise IndexingError("no_chunks", "No searchable text was found in the document.")

    try:
        result = ingest_chunks(document, chunks, client=client, deadline=deadline)
    except TimeBudgetExceeded:
        _over_budget(deadline, "embedding")
    except Document.DoesNotExist as exc:
        raise IndexingError("document_deleted", "The document was deleted while it was being indexed.") from exc

    headings = sum(1 for block in blocks if block.is_heading)
    return _Outcome(
        chunk_count=result.chunks,
        embedding_model=result.embedding_model,
        structure_method=report.method,
        stats={
            "pages": pdf_stats.pages,
            "characters": pdf_stats.characters,
            "body_size": pdf_stats.body_size,
            "typography_usable": pdf_stats.typography_usable,
            "margin_lines_dropped": pdf_stats.margin_lines_dropped,
            "headings": headings,
            "paragraphs": pdf_stats.paragraphs,
            "structure_windows": report.windows,
            "structure_windows_failed": report.windows_failed,
            "ai_headings": report.ai_headings,
            "levels_checked": report.leveled,
            "garbled_passages_skipped": garbled,
            "seconds": {
                "read": round(read_done - started, 1),
                "structure": round(structure_done - read_done, 1),
                "embed_and_store": round(time.monotonic() - structure_done, 1),
            },
        },
        warnings=_quality_warnings(pdf_stats, report, headings, chunks, garbled),
    )


def _check_budget(deadline: float, stage: str) -> None:
    if time.monotonic() > deadline:
        _over_budget(deadline, stage)


def _over_budget(deadline: float, stage: str) -> None:
    budget = settings.INDEXING_RUN_BUDGET_SECONDS
    logger.warning("Index run over its %ss budget during %s (%.0fs elapsed)", budget, stage, budget + time.monotonic() - deadline)
    raise IndexingError("time_budget", "Indexing took longer than its time budget.", retryable=True)


def _read_file(document: Document) -> bytes:
    key = document.file_url
    if not key:
        raise IndexingError("no_file", "The document has no file.")
    if not key.lower().endswith(".pdf"):
        raise IndexingError("unsupported_format", "Only PDF files can be indexed.")

    try:
        with get_file_storage().open(key, "rb") as handle:
            data = handle.read(MAX_FILE_BYTES + 1)
    except FileNotFoundError as exc:
        raise IndexingError("file_missing", "The stored file was not found.") from exc
    except Exception as exc:
        logger.warning("Could not read stored file for document %s", document.pk, exc_info=True)
        raise IndexingError("file_unavailable", "The stored file could not be read.", retryable=True) from exc

    if len(data) > MAX_FILE_BYTES:
        raise IndexingError("file_too_large", "The file is too large to index.")
    if not data.startswith(b"%PDF"):
        raise IndexingError("unsupported_format", "The file is not a PDF.")
    return data


def _quality_warnings(pdf_stats: PdfStats, report: StructureReport, headings: int, chunks, garbled: int) -> list[str]:
    """Notes for staff about a run that succeeded but may have produced a poor index."""
    notes = list(report.warnings)
    if garbled:
        notes.append(f"Skipped {garbled} passage(s) that looked like garbled text, for example from a map or diagram.")
    if not pdf_stats.typography_usable:
        notes.append("The PDF's text styling could not be used to find headings.")
    if headings == 0:
        notes.append("No section headings were found, so passages are labelled only with the document title.")
    if pdf_stats.pages >= 5 and len(chunks) < pdf_stats.pages * 0.3:
        notes.append(
            f"Only {len(chunks)} passages came from {pdf_stats.pages} pages; the PDF may be mostly images or tables."
        )
    median = statistics.median(len(chunk.content) for chunk in chunks)
    if median < 250:
        notes.append(f"Passages are unusually short (median {int(median)} characters); the document may be mostly tables.")
    return notes


def _drop_garbled(chunks):
    """Remove passages that are scattered letter fragments, and renumber what is left.

    Text pulled out of a map or diagram has no meaning to search for and only adds noise.
    """
    kept = [chunk for chunk in chunks if not _looks_garbled(chunk.content)]
    if len(kept) == len(chunks):
        return chunks, 0
    return [replace(chunk, index=position) for position, chunk in enumerate(kept)], len(chunks) - len(kept)


def _looks_garbled(text: str) -> bool:
    words = [token for token in text.split() if any(char.isalpha() for char in token)]
    if len(words) < 12:
        return False
    return sum(1 for token in words if len(token) <= 2) / len(words) > 0.6


# ----------------------------------------------------------------- failures


def _document_gone(run: DocumentIndexRun) -> bool:
    return not Document.objects.filter(pk=run.document_id).exists()


def _fail(run: DocumentIndexRun, code: str, *, retry: bool) -> DocumentIndexRun:
    if _document_gone(run):
        logger.info("Index run %s abandoned (%s): document %s was deleted", run.pk, code, run.document_id)
        return run
    now = timezone.now()
    if retry and run.attempts < settings.AI_MAX_ATTEMPTS:
        delay = min(BACKOFF_BASE_SECONDS * 2 ** (run.attempts - 1), MAX_BACKOFF_SECONDS)
        run.status = IndexStatus.PENDING
        run.error_code = code
        run.run_after = now + timedelta(seconds=delay)
        run.finished_at = None
        try:
            with transaction.atomic():
                run.save()
        except IntegrityError:
            # The file was replaced while this ran and a newer run is already waiting: it supersedes this one.
            return _finish_failed(run, "superseded", now)
        logger.warning("Index run %s failed (%s); retrying in %ss", run.pk, code, delay)
        return run
    return _finish_failed(run, code, now)


def _finish_failed(run: DocumentIndexRun, code: str, now) -> DocumentIndexRun:
    run.status = IndexStatus.FAILED
    run.error_code = code
    run.finished_at = now
    run.save()
    logger.warning("Index run %s failed: document=%s code=%s", run.pk, run.document_id, code)
    return run

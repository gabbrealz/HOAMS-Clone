"""
The queue behind AI triage, and the worker step that works through it.

A TicketAIAnalysis row is the job. It has the same shape as a document index run
(apps.documents.indexing), with one difference: a ticket has at most one analysis waiting or running
(a database constraint), so nothing here has to cope with a second run of the same ticket queueing
behind the first.

    queue_triage(ticket)       from create_ticket, inside the transaction that saves the ticket
    enqueue_analysis(ticket)   queue a re-run; returns the one already active, if there is one
    claim_analysis, process_analysis, ...   the worker step, driven by functions.py

A failure is recorded on the row and never raised. It never touches the ticket's last good result.
"""

from __future__ import annotations

import logging
from datetime import timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.ai.exceptions import AIError

from . import prompts, triage
from .events import request_triage
from .models import AnalysisStatus, ConcernTicket, TicketAIAnalysis

logger = logging.getLogger(__name__)
audit_logger = logging.getLogger("audit")

BACKOFF_BASE_SECONDS = 30
MAX_BACKOFF_SECONDS = 900
RETRY_RECLAIM_MIN_AGE = timedelta(seconds=60)
SWEEP_GRACE = timedelta(minutes=5)

ACTIVE = [AnalysisStatus.PENDING, AnalysisStatus.RUNNING]


def stuck_after() -> timedelta:
    """How long an analysis may stay "running" before its worker is presumed dead.

    Longer than the slowest healthy run: the embedding call plus every generation model, each
    allowed AI_REQUEST_TIMEOUT_SECONDS. Taking over a run that is still working would analyse the
    ticket twice.
    """
    calls = 2 + len(settings.GEMINI_FALLBACK_MODELS)
    return timedelta(seconds=calls * settings.AI_REQUEST_TIMEOUT_SECONDS + 60)


# ------------------------------------------------------------------ the queue


def queue_triage(ticket: ConcernTicket) -> None:
    """Record that a new ticket is to be analysed, or that AI analysis was off when it was submitted.

    Call inside the transaction that saves the ticket. Never raises: the AI must not be able to
    fail a submission. If the row cannot be saved the ticket simply has no analysis and is handled
    manually. The event that starts the analysis is sent after the commit, because the worker
    looks the row up as soon as it receives it.
    """
    status = AnalysisStatus.PENDING if settings.AI_TRIAGE_ENABLED else AnalysisStatus.SKIPPED
    try:
        with transaction.atomic():  # a savepoint, so a failure here leaves the ticket's transaction usable
            analysis = TicketAIAnalysis.objects.create(ticket=ticket, status=status)
    except Exception:
        logger.exception("ticket_triage_not_queued ticket_id=%s", ticket.pk)
        return

    if status == AnalysisStatus.PENDING:
        transaction.on_commit(lambda: request_triage(analysis.pk))


def enqueue_analysis(ticket: ConcernTicket, *, requested_by=None) -> TicketAIAnalysis:
    """Queue an analysis of an existing ticket, e.g. a manual re-run.

    If one is already waiting or running for the ticket it is returned instead of queueing a
    second one. The caller sends the event (request_triage) after its transaction commits.
    """
    for _ in range(2):
        try:
            with transaction.atomic():
                return TicketAIAnalysis.objects.create(ticket=ticket, requested_by=requested_by)
        except IntegrityError:
            active = TicketAIAnalysis.objects.filter(ticket=ticket, status__in=ACTIVE).first()
            if active is not None:
                return active
    raise RuntimeError("Could not queue an analysis.")


def claim_analysis(analysis_id: int, now=None) -> TicketAIAnalysis | None:
    """Take one analysis for processing, or None if it cannot be taken now.

    None means it is already running or finished, not yet due, or gone because its ticket was
    deleted. Safe with several workers: a row is claimed by exactly one.
    """
    now = now or timezone.now()
    with transaction.atomic():
        analysis = (
            TicketAIAnalysis.objects.select_for_update(skip_locked=True, of=("self",))
            .select_related("ticket")
            .filter(pk=analysis_id, status=AnalysisStatus.PENDING, run_after__lte=now)
            .first()
        )
        if analysis is None:
            return None
        analysis.status = AnalysisStatus.RUNNING
        analysis.attempts += 1
        analysis.started_at = now
        analysis.finished_at = None
        analysis.error_code = ""
        analysis.save(update_fields=["status", "attempts", "started_at", "finished_at", "error_code", "updated_at"])

    audit_logger.info(
        "ai_analysis_started ticket_id=%s analysis_id=%s attempt=%d requested_by=%s",
        analysis.ticket_id,
        analysis.pk,
        analysis.attempts,
        analysis.requested_by_id or "-",
    )
    return analysis


def reclaim_stuck_analyses(now=None) -> int:
    """Recover analyses whose worker died mid-run (a deploy or crash). Returns how many were touched."""
    now = now or timezone.now()
    touched = 0
    for analysis in TicketAIAnalysis.objects.filter(status=AnalysisStatus.RUNNING, started_at__lt=now - stuck_after()):
        touched += 1
        _requeue_stuck(analysis, now)
    return touched


def reclaim_analysis(analysis_id: int, *, min_age: timedelta = RETRY_RECLAIM_MIN_AGE, now=None) -> bool:
    """Take back one analysis that is marked running but whose worker is known to be gone.

    For a caller retrying after its own earlier attempt died, so it need not wait for stuck_after().
    `min_age` guards against taking one that has only just started. Returns True if it was put back
    in the queue (or failed, if it is out of attempts).
    """
    now = now or timezone.now()
    with transaction.atomic():
        analysis = (
            TicketAIAnalysis.objects.select_for_update(skip_locked=True)
            .filter(pk=analysis_id, status=AnalysisStatus.RUNNING, started_at__lt=now - min_age)
            .first()
        )
        if analysis is None:
            return False
        _requeue_stuck(analysis, now)
    return True


def orphaned_analysis_ids(*, grace: timedelta = SWEEP_GRACE, limit: int = 50, now=None) -> list[int]:
    """Queued analyses that are due but have waited longer than `grace`: no function is working on them.

    One is normally claimed seconds after it is due. One that is not lost its event (Inngest was
    unreachable, or the function gave up).
    """
    now = now or timezone.now()
    return list(
        TicketAIAnalysis.objects.filter(status=AnalysisStatus.PENDING, run_after__lte=now - grace)
        .order_by("run_after", "id")
        .values_list("pk", flat=True)[:limit]
    )


def fail_analysis(analysis_id: int, code: str, now=None) -> bool:
    """Mark an unfinished analysis failed, for a caller that has given up on it. False if finished or gone."""
    with transaction.atomic():
        analysis = (
            TicketAIAnalysis.objects.select_for_update().filter(pk=analysis_id, status__in=ACTIVE).first()
        )
        if analysis is None:
            return False
        _finish_failed(analysis, code, now or timezone.now())
    return True


def _requeue_stuck(analysis: TicketAIAnalysis, now) -> None:
    if analysis.attempts >= settings.AI_MAX_ATTEMPTS:
        _finish_failed(analysis, "stuck", now)
        return
    analysis.status = AnalysisStatus.PENDING
    analysis.run_after = now
    analysis.save(update_fields=["status", "run_after", "updated_at"])


# ------------------------------------------------------------------ one run


def process_analysis(analysis: TicketAIAnalysis, *, client=None) -> TicketAIAnalysis:
    """Do the work for a claimed analysis and record the outcome. Failures are recorded, not raised.

    If the ticket is deleted while this runs, its analyses go with it. Nothing is recorded then,
    and the analysis is returned as it was.
    """
    try:
        outcome = triage.perform(triage.load_ticket_input(analysis.ticket), client=client)
        return triage.store_outcome(analysis, outcome)
    except (AIError, triage.TriageError) as exc:
        return _fail(analysis, exc.code, retry=exc.retryable)
    except Exception:
        logger.exception("Ticket analysis %s failed unexpectedly", analysis.pk)
        return _fail(analysis, "internal_error", retry=False)


def _fail(analysis: TicketAIAnalysis, code: str, *, retry: bool) -> TicketAIAnalysis:
    if not ConcernTicket.objects.filter(pk=analysis.ticket_id).exists():
        logger.info("Ticket analysis %s abandoned (%s): ticket %s was deleted", analysis.pk, code, analysis.ticket_id)
        return analysis
    now = timezone.now()
    if retry and analysis.attempts < settings.AI_MAX_ATTEMPTS:
        delay = min(BACKOFF_BASE_SECONDS * 2 ** (analysis.attempts - 1), MAX_BACKOFF_SECONDS)
        analysis.status = AnalysisStatus.PENDING
        analysis.error_code = code
        analysis.run_after = now + timedelta(seconds=delay)
        analysis.finished_at = None
        analysis.save(update_fields=["status", "error_code", "run_after", "finished_at", "updated_at"])
        logger.warning("Ticket analysis %s failed (%s); retrying in %ss", analysis.pk, code, delay)
        return analysis
    return _finish_failed(analysis, code, now)


def _finish_failed(analysis: TicketAIAnalysis, code: str, now) -> TicketAIAnalysis:
    analysis.status = AnalysisStatus.FAILED
    analysis.error_code = code
    analysis.finished_at = now
    analysis.save(update_fields=["status", "error_code", "finished_at", "updated_at"])
    audit_logger.warning(
        "ai_analysis_failed ticket_id=%s analysis_id=%s attempts=%d code=%s prompt_version=%s",
        analysis.ticket_id,
        analysis.pk,
        analysis.attempts,
        code,
        prompts.PROMPT_VERSION,
    )
    return analysis

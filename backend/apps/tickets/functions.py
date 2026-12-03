"""The Inngest function that runs AI triage for one ticket.

The queue is the TicketAIAnalysis table, not Inngest: the event only says "look at analysis N". The
function claims the row under the rules in triage_queue.py, so two functions can never analyse one
ticket at the same time.

An analysis that fails for a temporary reason is put back in the queue with a later run_after
(triage_queue.py). This function then sleeps until that time and claims it again, so one function
run follows an analysis through all its attempts.

Each attempt is one step. Everything a step returns is stored by Inngest as JSON.
"""

import datetime

import inngest
from django.conf import settings
from django.utils import timezone

from apps.notifications.client import inngest_client

from .events import TICKET_TRIAGE_REQUESTED
from .models import AnalysisStatus, TicketAIAnalysis
from .triage_queue import (
    claim_analysis,
    fail_analysis,
    orphaned_analysis_ids,
    process_analysis,
    reclaim_analysis,
    reclaim_stuck_analyses,
    stuck_after,
)

# Nothing more to do for the analysis.
FINISHED = {"succeeded", "failed", "skipped", "gone", "abandoned"}
BUSY_RECHECK = datetime.timedelta(seconds=60)
BLOCKED_RECHECK = datetime.timedelta(seconds=30)


def _attempt(analysis_id: int, retrying: bool) -> dict:
    """The body of one step: claim the analysis, process it, say what happened."""
    reclaim_analysis(analysis_id, min_age=stuck_after())
    if retrying:
        # This step is being retried, so the attempt before it died (a deploy or restart) and
        # left the analysis marked as running.
        reclaim_analysis(analysis_id)

    analysis = claim_analysis(analysis_id)
    if analysis is None:
        return _why_not_claimed(analysis_id)
    return _summarize(process_analysis(analysis))


def _summarize(analysis: TicketAIAnalysis) -> dict:
    if analysis.status == AnalysisStatus.SUCCEEDED:
        return {"state": "succeeded"}
    if analysis.status == AnalysisStatus.FAILED:
        return {"state": "failed", "code": analysis.error_code}
    if analysis.status == AnalysisStatus.PENDING:
        return {"state": "retry", "code": analysis.error_code, "until": analysis.run_after.isoformat()}
    return {"state": "abandoned"}  # the ticket was deleted while the analysis was working


def _why_not_claimed(analysis_id: int) -> dict:
    analysis = TicketAIAnalysis.objects.filter(pk=analysis_id).first()
    if analysis is None:
        return {"state": "gone"}
    if analysis.status == AnalysisStatus.SUCCEEDED:
        return {"state": "succeeded"}
    if analysis.status == AnalysisStatus.FAILED:
        return {"state": "failed", "code": analysis.error_code}
    if analysis.status == AnalysisStatus.SKIPPED:
        return {"state": "skipped"}

    now = timezone.now()
    if analysis.status == AnalysisStatus.PENDING:
        # Not due yet, or being claimed by another worker right now.
        until = analysis.run_after if analysis.run_after > now else now + BLOCKED_RECHECK
    else:
        until = now + BUSY_RECHECK  # running elsewhere
    return {"state": "wait", "until": until.isoformat()}


def _mark_failed(ctx: inngest.ContextSync) -> None:
    """Runs once this function has failed for good (an error outside the analysis itself)."""
    original = (ctx.event.data.get("event") or {}).get("data") or {}
    analysis_id = original.get("analysis_id")
    if analysis_id and fail_analysis(analysis_id, "worker_error"):
        ctx.logger.error("ticket_triage_function_failed analysis_id=%s", analysis_id)


@inngest_client.create_function(
    fn_id="ticket-triage",
    name="Ticket: AI triage",
    trigger=inngest.TriggerEvent(event=TICKET_TRIAGE_REQUESTED),
    # One analysis at a time keeps inside Gemini's per-minute limits, which document indexing
    # shares. Sleeping between attempts does not hold the slot.
    concurrency=[inngest.Concurrency(limit=1)],
    retries=3,
    on_failure=_mark_failed,
)
def triage_ticket(ctx: inngest.ContextSync) -> dict:
    analysis_id = ctx.event.data["analysis_id"]

    for round_number in range(1, settings.AI_MAX_ATTEMPTS + 5):
        result = ctx.step.run(f"attempt-{round_number}", _attempt, analysis_id, ctx.attempt > 0)
        if result["state"] in FINISHED:
            ctx.logger.info("ticket_triage_finished analysis_id=%s result=%s", analysis_id, result)
            return result
        ctx.step.sleep_until(f"wait-{round_number}", datetime.datetime.fromisoformat(result["until"]))

    # The analysis is still queued; the hourly sweep sends it again.
    ctx.logger.warning("ticket_triage_gave_up analysis_id=%s", analysis_id)
    return {"state": "gave_up"}


# ----------------------------------------------------------------------- sweep


def _find_orphans() -> dict:
    reclaim_stuck_analyses()
    now = timezone.now()
    # The hour is part of the event id below. It is stored in the step so a replay of this
    # function uses the same one.
    return {"analysis_ids": orphaned_analysis_ids(now=now), "hour": now.strftime("%Y%m%d%H")}


@inngest_client.create_function(
    fn_id="ticket-triage-sweep",
    name="Ticket: restart AI triage that was lost",
    trigger=inngest.TriggerCron(cron="0 * * * *"),
)
def sweep_ticket_triage(ctx: inngest.ContextSync) -> dict:
    """A safety net, not the main path: sends the event again for analyses nothing is working on.

    Covers a lost event, an Inngest outage during a submission, a function that gave up, and an
    analysis whose worker died (recovered here, then picked up by the next sweep).
    """
    found = ctx.step.run("find-orphans", _find_orphans)
    if found["analysis_ids"]:
        ctx.step.send_event(
            "request-triage",
            [
                inngest.Event(
                    name=TICKET_TRIAGE_REQUESTED,
                    # The analysis's own event id would be ignored: Inngest remembers it for 24 hours.
                    id=f"ticket-triage-analysis-{analysis_id}-sweep-{found['hour']}",
                    data={"analysis_id": analysis_id},
                )
                for analysis_id in found["analysis_ids"]
            ],
        )
        ctx.logger.warning("ticket_triage_sweep_requeued analysis_ids=%s", found["analysis_ids"])
    return {"requeued": len(found["analysis_ids"])}


# What config/urls.py registers with Inngest when AI triage is enabled.
FUNCTIONS = [triage_ticket, sweep_ticket_triage]

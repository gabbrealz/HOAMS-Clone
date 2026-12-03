"""The Inngest function that indexes one document.

The queue is the DocumentIndexRun table, not Inngest: the event only says "look at run N". The
function claims the run under the same rules as the command-line worker, so the two can never
index one document at the same time.

A run that fails for a temporary reason is put back in the queue with a later run_after
(indexing.py). This function then sleeps until that time and claims it again, so one function
run follows a run through all its attempts.

Each attempt is one step. Everything a step returns is stored by Inngest as JSON.
"""

import datetime

import inngest
from django.conf import settings
from django.utils import timezone

from apps.notifications.client import inngest_client

from .events import DOCUMENT_INDEX_REQUESTED
from .indexing import (
    STUCK_AFTER,
    claim_run,
    fail_run,
    orphaned_run_ids,
    process_run,
    reclaim_run,
    reclaim_stuck_runs,
)
from .models import DocumentIndexRun, IndexStatus

# Nothing more to do for the run.
FINISHED = {"succeeded", "failed", "gone", "abandoned"}
BUSY_RECHECK = datetime.timedelta(seconds=60)
BLOCKED_RECHECK = datetime.timedelta(seconds=30)


def _attempt(run_id: int, retrying: bool) -> dict:
    """The body of one step: claim the run, process it, say what happened."""
    reclaim_run(run_id, min_age=STUCK_AFTER)
    if retrying:
        # This step is being retried, so the attempt before it died (a deploy or restart) and
        # left the run marked as running.
        reclaim_run(run_id)

    run = claim_run(run_id)
    if run is None:
        return _why_not_claimed(run_id)
    return _summarize(process_run(run))


def _summarize(run: DocumentIndexRun) -> dict:
    if run.status == IndexStatus.SUCCEEDED:
        return {"state": "succeeded", "chunks": run.chunk_count}
    if run.status == IndexStatus.FAILED:
        return {"state": "failed", "code": run.error_code}
    if run.status == IndexStatus.PENDING:
        return {"state": "retry", "code": run.error_code, "until": run.run_after.isoformat()}
    return {"state": "abandoned"}  # the document was deleted while the run was working


def _why_not_claimed(run_id: int) -> dict:
    run = DocumentIndexRun.objects.filter(pk=run_id).first()
    if run is None:
        return {"state": "gone"}
    if run.status == IndexStatus.SUCCEEDED:
        return {"state": "succeeded", "chunks": run.chunk_count}
    if run.status == IndexStatus.FAILED:
        return {"state": "failed", "code": run.error_code}

    now = timezone.now()
    if run.status == IndexStatus.PENDING:
        # Not due yet, or waiting behind a running run of the same document.
        until = run.run_after if run.run_after > now else now + BLOCKED_RECHECK
    else:
        until = now + BUSY_RECHECK  # running elsewhere
    return {"state": "wait", "until": until.isoformat()}


def _mark_failed(ctx: inngest.ContextSync) -> None:
    """Runs once this function has failed for good (an error outside the indexing itself)."""
    original = (ctx.event.data.get("event") or {}).get("data") or {}
    run_id = original.get("run_id")
    if run_id and fail_run(run_id, "worker_error"):
        ctx.logger.error("document_index_function_failed run_id=%s", run_id)


@inngest_client.create_function(
    fn_id="document-index",
    name="Document: index for search",
    trigger=inngest.TriggerEvent(event=DOCUMENT_INDEX_REQUESTED),
    # One document at a time keeps inside Gemini's per-minute limits. Sleeping between attempts
    # does not hold the slot.
    concurrency=[inngest.Concurrency(limit=1)],
    retries=3,
    on_failure=_mark_failed,
)
def index_document(ctx: inngest.ContextSync) -> dict:
    run_id = ctx.event.data["run_id"]

    for round_number in range(1, settings.AI_MAX_ATTEMPTS + 5):
        result = ctx.step.run(f"attempt-{round_number}", _attempt, run_id, ctx.attempt > 0)
        if result["state"] in FINISHED:
            ctx.logger.info("document_index_finished run_id=%s result=%s", run_id, result)
            return result
        ctx.step.sleep_until(
            f"wait-{round_number}", datetime.datetime.fromisoformat(result["until"])
        )

    # The run is still queued; the hourly sweep sends it again.
    ctx.logger.warning("document_index_gave_up run_id=%s", run_id)
    return {"state": "gave_up"}


# ----------------------------------------------------------------------- sweep


def _find_orphans() -> dict:
    reclaim_stuck_runs()
    now = timezone.now()
    # The hour is part of the event id below. It is stored in the step so a replay of this
    # function uses the same one.
    return {"run_ids": orphaned_run_ids(now=now), "hour": now.strftime("%Y%m%d%H")}


@inngest_client.create_function(
    fn_id="document-index-sweep",
    name="Document: restart indexing that was lost",
    trigger=inngest.TriggerCron(cron="0 * * * *"),
)
def sweep_document_index(ctx: inngest.ContextSync) -> dict:
    """A safety net, not the main path: sends the event again for runs nothing is working on.

    Covers a lost event, an Inngest outage during an upload, a function that gave up, and a run
    whose worker died (recovered here, then picked up by the next sweep).
    """
    found = ctx.step.run("find-orphans", _find_orphans)
    if found["run_ids"]:
        ctx.step.send_event(
            "request-index",
            [
                inngest.Event(
                    name=DOCUMENT_INDEX_REQUESTED,
                    # The run's own event id would be ignored: Inngest remembers it for 24 hours.
                    id=f"document-index-run-{run_id}-sweep-{found['hour']}",
                    data={"run_id": run_id},
                )
                for run_id in found["run_ids"]
            ],
        )
        ctx.logger.warning("document_index_sweep_requeued run_ids=%s", found["run_ids"])
    return {"requeued": len(found["run_ids"])}


# What config/urls.py registers with Inngest when document indexing is enabled.
FUNCTIONS = [index_document, sweep_document_index]

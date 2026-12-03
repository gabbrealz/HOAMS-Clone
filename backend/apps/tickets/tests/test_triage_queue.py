from datetime import timedelta
from unittest import mock

from django.db import DatabaseError
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.ai.exceptions import AIBlockedError, AITransientError
from apps.ai.fake import FakeAIClient
from apps.tickets import prompts
from apps.tickets.models import AnalysisStatus, ConcernTicket, TicketAIAnalysis, TicketCategory
from apps.tickets.triage_queue import (
    claim_analysis,
    enqueue_analysis,
    fail_analysis,
    orphaned_analysis_ids,
    process_analysis,
    queue_triage,
    reclaim_analysis,
    reclaim_stuck_analyses,
    stuck_after,
)

from .helpers import CONCERN, make_ticket, reply

REQUEST = "apps.tickets.triage_queue.request_triage"
NO_SECTION = reply(cited_passages=[], no_relevant_section=True)


def running():
    return claim_analysis(enqueue_analysis(make_ticket()).pk)


class EnqueueTests(TestCase):
    def test_a_second_request_returns_the_active_analysis(self):
        ticket = make_ticket()
        first = enqueue_analysis(ticket)
        self.assertEqual(enqueue_analysis(ticket).pk, first.pk)
        self.assertEqual(TicketAIAnalysis.objects.count(), 1)

    def test_a_running_analysis_counts_as_active(self):
        ticket = make_ticket()
        claimed = claim_analysis(enqueue_analysis(ticket).pk)
        self.assertEqual(enqueue_analysis(ticket).pk, claimed.pk)

    def test_a_finished_analysis_does_not_block_a_new_one(self):
        ticket = make_ticket()
        TicketAIAnalysis.objects.create(ticket=ticket, status=AnalysisStatus.SUCCEEDED)
        self.assertEqual(enqueue_analysis(ticket).status, AnalysisStatus.PENDING)
        self.assertEqual(TicketAIAnalysis.objects.count(), 2)


class ClaimTests(TestCase):
    def test_claim_marks_the_analysis_running_once(self):
        analysis = enqueue_analysis(make_ticket())
        claimed = claim_analysis(analysis.pk)
        self.assertEqual((claimed.status, claimed.attempts), (AnalysisStatus.RUNNING, 1))
        self.assertIsNotNone(claimed.started_at)
        self.assertIsNone(claim_analysis(analysis.pk))

    def test_an_analysis_that_is_not_due_is_not_claimed(self):
        analysis = enqueue_analysis(make_ticket())
        TicketAIAnalysis.objects.filter(pk=analysis.pk).update(run_after=timezone.now() + timedelta(hours=1))
        self.assertIsNone(claim_analysis(analysis.pk))

    def test_a_skipped_analysis_is_never_claimed(self):
        skipped = TicketAIAnalysis.objects.create(ticket=make_ticket(), status=AnalysisStatus.SKIPPED)
        self.assertIsNone(claim_analysis(skipped.pk))


class StuckAfterTests(TestCase):
    @override_settings(AI_REQUEST_TIMEOUT_SECONDS=60, GEMINI_FALLBACK_MODELS=[])
    def test_covers_the_embedding_and_one_generation_call(self):
        self.assertEqual(stuck_after(), timedelta(seconds=180))

    @override_settings(AI_REQUEST_TIMEOUT_SECONDS=60, GEMINI_FALLBACK_MODELS=["a", "b"])
    def test_grows_with_each_fallback_model(self):
        self.assertEqual(stuck_after(), timedelta(seconds=300))


class ReclaimTests(TestCase):
    def test_an_analysis_that_just_started_is_not_taken_back(self):
        self.assertFalse(reclaim_analysis(running().pk))

    def test_an_old_analysis_goes_back_to_the_queue(self):
        analysis = running()
        self.assertTrue(reclaim_analysis(analysis.pk, min_age=timedelta(0)))
        analysis.refresh_from_db()
        self.assertEqual(analysis.status, AnalysisStatus.PENDING)

    @override_settings(AI_MAX_ATTEMPTS=1)
    def test_one_out_of_attempts_fails_as_stuck(self):
        analysis = running()
        reclaim_analysis(analysis.pk, min_age=timedelta(0))
        analysis.refresh_from_db()
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.FAILED, "stuck"))

    def test_stuck_analyses_are_found_only_after_the_threshold(self):
        running()
        self.assertEqual(reclaim_stuck_analyses(), 0)
        later = timezone.now() + stuck_after() + timedelta(minutes=1)
        self.assertEqual(reclaim_stuck_analyses(now=later), 1)


class FailAnalysisTests(TestCase):
    def test_marks_an_unfinished_analysis_failed(self):
        analysis = enqueue_analysis(make_ticket())
        self.assertTrue(fail_analysis(analysis.pk, "worker_error"))
        analysis.refresh_from_db()
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.FAILED, "worker_error"))

    def test_leaves_a_finished_or_missing_analysis_alone(self):
        analysis = enqueue_analysis(make_ticket())
        fail_analysis(analysis.pk, "worker_error")
        self.assertFalse(fail_analysis(analysis.pk, "again"))
        self.assertFalse(fail_analysis(999999, "missing"))


class OrphanTests(TestCase):
    def test_only_analyses_that_waited_past_the_grace_period(self):
        old = enqueue_analysis(make_ticket())
        TicketAIAnalysis.objects.filter(pk=old.pk).update(run_after=timezone.now() - timedelta(minutes=10))
        enqueue_analysis(make_ticket())
        self.assertEqual(orphaned_analysis_ids(), [old.pk])

    def test_running_and_skipped_analyses_are_not_orphans(self):
        claimed = running()
        skipped = TicketAIAnalysis.objects.create(ticket=make_ticket(), status=AnalysisStatus.SKIPPED)
        long_ago = timezone.now() - timedelta(hours=1)
        TicketAIAnalysis.objects.filter(pk__in=[claimed.pk, skipped.pk]).update(run_after=long_ago)
        self.assertEqual(orphaned_analysis_ids(), [])


class ProcessAnalysisTests(TestCase):
    def setUp(self):
        self.ticket = make_ticket()

    def claimed(self):
        return claim_analysis(enqueue_analysis(self.ticket).pk)

    def process(self, *responses):
        return process_analysis(self.claimed(), client=FakeAIClient(responses=list(responses)))

    def test_success_records_the_result(self):
        analysis = self.process(NO_SECTION)
        self.assertEqual(analysis.status, AnalysisStatus.SUCCEEDED)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.ai_suggested_category.slug, "noise")

    def test_a_temporary_ai_error_is_queued_for_later(self):
        analysis = self.process(AITransientError("quota", code="http_429"))
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.PENDING, "http_429"))
        self.assertGreater(analysis.run_after, timezone.now())

    def test_an_unusable_reply_is_retried(self):
        analysis = self.process("not json")
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.PENDING, "invalid_reply"))

    def test_a_declined_prompt_is_final(self):
        analysis = self.process(AIBlockedError("declined"))
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.FAILED, "blocked"))

    @override_settings(AI_MAX_ATTEMPTS=1)
    def test_a_temporary_error_out_of_attempts_is_final(self):
        analysis = self.process(AITransientError("quota", code="http_429"))
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.FAILED, "http_429"))

    def test_an_unexpected_error_is_recorded_not_raised(self):
        with self.assertLogs("apps.tickets.triage_queue", "ERROR"):
            analysis = self.process(RuntimeError("boom"))
        self.assertEqual((analysis.status, analysis.error_code), (AnalysisStatus.FAILED, "internal_error"))

    def test_a_failure_leaves_the_last_good_suggestion_alone(self):
        noise = TicketCategory.objects.get(slug="noise")
        ConcernTicket.objects.filter(pk=self.ticket.pk).update(ai_suggested_category=noise, ai_analysis_summary="Earlier")

        self.process(AIBlockedError("declined"))

        self.ticket.refresh_from_db()
        self.assertEqual((self.ticket.ai_suggested_category, self.ticket.ai_analysis_summary), (noise, "Earlier"))

    def test_a_ticket_deleted_mid_run_is_not_an_error(self):
        analysis = self.claimed()
        self.ticket.delete()

        result = process_analysis(analysis, client=FakeAIClient(responses=[AITransientError("quota")]))

        self.assertEqual(result.status, AnalysisStatus.RUNNING)
        self.assertEqual(TicketAIAnalysis.objects.count(), 0)


class AuditLogTests(TestCase):
    def claimed(self):
        return claim_analysis(enqueue_analysis(make_ticket()).pk)

    def test_a_claim_is_logged_without_the_ticket_text(self):
        analysis = enqueue_analysis(make_ticket())

        with self.assertLogs("audit", "INFO") as logs:
            claim_analysis(analysis.pk)

        line = logs.output[0]
        self.assertIn("ai_analysis_started", line)
        self.assertIn(f"analysis_id={analysis.pk}", line)
        self.assertIn("attempt=1", line)
        self.assertNotIn(CONCERN, line)

    def test_a_success_is_logged_with_the_prompt_version(self):
        analysis = self.claimed()

        with self.assertLogs("audit", "INFO") as logs:
            process_analysis(analysis, client=FakeAIClient(responses=[NO_SECTION]))

        line = next(line for line in logs.output if "ai_analysis_succeeded" in line)
        self.assertIn(f"prompt_version={prompts.PROMPT_VERSION}", line)
        self.assertNotIn(CONCERN, line)

    def test_a_final_failure_is_logged_with_its_code(self):
        analysis = self.claimed()

        with self.assertLogs("audit", "WARNING") as logs:
            process_analysis(analysis, client=FakeAIClient(responses=[AIBlockedError("declined")]))

        line = logs.output[0]
        self.assertIn("ai_analysis_failed", line)
        self.assertIn("code=blocked", line)

    def test_a_failure_that_will_be_retried_is_not_logged_as_final(self):
        analysis = self.claimed()

        with self.assertNoLogs("audit", "WARNING"):
            process_analysis(analysis, client=FakeAIClient(responses=[AITransientError("quota", code="http_429")]))


class QueueTriageTests(TestCase):
    def setUp(self):
        self.ticket = make_ticket()

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_an_enabled_submission_is_queued_and_the_event_sent_after_the_commit(self):
        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            queue_triage(self.ticket)
            request.assert_not_called()

        analysis = TicketAIAnalysis.objects.get()
        self.assertEqual(analysis.status, AnalysisStatus.PENDING)
        request.assert_called_once_with(analysis.pk)

    @override_settings(AI_TRIAGE_ENABLED=False)
    def test_a_disabled_submission_is_recorded_as_skipped_and_sends_nothing(self):
        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            queue_triage(self.ticket)

        self.assertEqual(TicketAIAnalysis.objects.get().status, AnalysisStatus.SKIPPED)
        request.assert_not_called()

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_failing_to_save_the_row_is_logged_not_raised(self):
        with mock.patch.object(TicketAIAnalysis.objects, "create", side_effect=DatabaseError("down")):
            with self.assertLogs("apps.tickets.triage_queue", "ERROR"):
                queue_triage(self.ticket)

        self.assertEqual(TicketAIAnalysis.objects.count(), 0)

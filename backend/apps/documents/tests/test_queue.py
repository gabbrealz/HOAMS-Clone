from datetime import timedelta
from unittest import mock

from django.test import TestCase, override_settings
from django.utils import timezone

from apps.ai.exceptions import AITransientError
from apps.documents.indexing import (
    STUCK_AFTER,
    IndexingError,
    claim_run,
    enqueue_index,
    fail_run,
    orphaned_run_ids,
    process_run,
    reclaim_run,
    reclaim_stuck_runs,
)
from apps.documents.models import Document, DocumentIndexRun, IndexStatus

from .helpers import make_document, make_old, outcome

INDEX = "apps.documents.indexing._index"


class EnqueueTests(TestCase):
    def test_a_second_request_returns_the_waiting_run(self):
        document = make_document()
        first = enqueue_index(document)
        second = enqueue_index(document)
        self.assertEqual(first.pk, second.pk)
        self.assertEqual(DocumentIndexRun.objects.count(), 1)


class ClaimTests(TestCase):
    def test_claim_marks_the_run_running_once(self):
        run = enqueue_index(make_document())
        claimed = claim_run(run.pk)
        self.assertEqual(claimed.status, IndexStatus.RUNNING)
        self.assertEqual(claimed.attempts, 1)
        self.assertIsNotNone(claimed.started_at)
        self.assertIsNone(claim_run(run.pk))

    def test_a_run_that_is_not_due_is_not_claimed(self):
        run = enqueue_index(make_document())
        DocumentIndexRun.objects.filter(pk=run.pk).update(run_after=timezone.now() + timedelta(hours=1))
        self.assertIsNone(claim_run(run.pk))

    def test_a_newer_run_waits_for_the_running_run_of_the_same_document(self):
        document = make_document()
        claim_run(enqueue_index(document).pk)
        newer = enqueue_index(document)
        self.assertIsNone(claim_run(newer.pk))

    def test_runs_of_other_documents_are_not_blocked(self):
        claim_run(enqueue_index(make_document("A")).pk)
        other = enqueue_index(make_document("B"))
        self.assertIsNotNone(claim_run(other.pk))


class ReclaimTests(TestCase):
    def test_a_run_that_just_started_is_not_taken_back(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        self.assertFalse(reclaim_run(run.pk))

    def test_an_old_run_goes_back_to_the_queue(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        self.assertTrue(reclaim_run(run.pk, min_age=timedelta(0)))
        run.refresh_from_db()
        self.assertEqual(run.status, IndexStatus.PENDING)

    @override_settings(AI_MAX_ATTEMPTS=1)
    def test_a_run_out_of_attempts_fails_as_stuck(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        reclaim_run(run.pk, min_age=timedelta(0))
        run.refresh_from_db()
        self.assertEqual(run.status, IndexStatus.FAILED)
        self.assertEqual(run.error_code, "stuck")

    def test_stuck_runs_are_found_only_after_the_threshold(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        self.assertEqual(reclaim_stuck_runs(), 0)
        later = timezone.now() + STUCK_AFTER + timedelta(minutes=1)
        self.assertEqual(reclaim_stuck_runs(now=later), 1)


class FailRunTests(TestCase):
    def test_marks_an_unfinished_run_failed(self):
        run = enqueue_index(make_document())
        self.assertTrue(fail_run(run.pk, "worker_error"))
        run.refresh_from_db()
        self.assertEqual((run.status, run.error_code), (IndexStatus.FAILED, "worker_error"))

    def test_leaves_a_finished_or_missing_run_alone(self):
        run = enqueue_index(make_document())
        fail_run(run.pk, "worker_error")
        self.assertFalse(fail_run(run.pk, "again"))
        self.assertFalse(fail_run(999999, "missing"))


class OrphanTests(TestCase):
    def test_only_runs_that_waited_past_the_grace_period(self):
        old = enqueue_index(make_document("Old"))
        make_old(old.pk)
        enqueue_index(make_document("Fresh"))
        self.assertEqual(orphaned_run_ids(), [old.pk])

    def test_runs_waiting_behind_a_running_run_are_not_orphans(self):
        document = make_document()
        claim_run(enqueue_index(document).pk)
        waiting = enqueue_index(document)
        make_old(waiting.pk)
        self.assertEqual(orphaned_run_ids(), [])


class ProcessRunTests(TestCase):
    def claimed(self, document=None):
        return claim_run(enqueue_index(document or make_document()).pk)

    def test_success_records_the_outcome(self):
        with mock.patch(INDEX, return_value=outcome(7)):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.chunk_count), (IndexStatus.SUCCEEDED, 7))

    def test_a_retryable_failure_is_queued_for_later(self):
        error = IndexingError("time_budget", retryable=True)
        with mock.patch(INDEX, side_effect=error):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.error_code), (IndexStatus.PENDING, "time_budget"))
        self.assertGreater(run.run_after, timezone.now())

    def test_a_temporary_ai_error_is_queued_for_later(self):
        with mock.patch(INDEX, side_effect=AITransientError("quota", code="http_429")):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.error_code), (IndexStatus.PENDING, "http_429"))

    @override_settings(AI_MAX_ATTEMPTS=1)
    def test_a_retryable_failure_out_of_attempts_is_final(self):
        with mock.patch(INDEX, side_effect=IndexingError("time_budget", retryable=True)):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.error_code), (IndexStatus.FAILED, "time_budget"))

    def test_a_permanent_failure_is_final(self):
        with mock.patch(INDEX, side_effect=IndexingError("no_text")):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.error_code), (IndexStatus.FAILED, "no_text"))

    def test_an_unexpected_error_is_recorded_not_raised(self):
        with mock.patch(INDEX, side_effect=RuntimeError("boom")), self.assertLogs("apps.documents.indexing", "ERROR"):
            run = process_run(self.claimed())
        self.assertEqual((run.status, run.error_code), (IndexStatus.FAILED, "internal_error"))

    def test_a_newer_run_supersedes_a_failed_retry(self):
        document = make_document()
        running = self.claimed(document)
        enqueue_index(document)  # the file was replaced while this ran
        with mock.patch(INDEX, side_effect=IndexingError("time_budget", retryable=True)):
            run = process_run(running)
        self.assertEqual((run.status, run.error_code), (IndexStatus.FAILED, "superseded"))

    def test_deleting_the_document_mid_run_is_not_an_error(self):
        document = make_document()
        running = self.claimed(document)

        def delete_then_fail(*args, **kwargs):
            Document.objects.filter(pk=document.pk).delete()
            raise IndexingError("document_deleted")

        with mock.patch(INDEX, side_effect=delete_then_fail):
            process_run(running)
        self.assertEqual(DocumentIndexRun.objects.count(), 0)

import datetime
from unittest import mock

from django.test import TestCase
from django.utils import timezone

from apps.documents import functions
from apps.documents.indexing import IndexingError, claim_run, enqueue_index
from apps.documents.models import DocumentIndexRun

from .helpers import make_document, make_old, outcome

INDEX = "apps.documents.indexing._index"


class WhyNotClaimedTests(TestCase):
    def test_a_missing_run_is_gone(self):
        self.assertEqual(functions._why_not_claimed(999999), {"state": "gone"})

    def test_a_finished_run_is_reported_as_finished(self):
        run = enqueue_index(make_document())
        with mock.patch(INDEX, return_value=outcome(3)):
            functions._attempt(run.pk, False)
        self.assertEqual(functions._why_not_claimed(run.pk), {"state": "succeeded", "chunks": 3})

    def test_a_run_that_is_not_due_waits_until_it_is(self):
        run = enqueue_index(make_document())
        later = timezone.now() + datetime.timedelta(hours=1)
        DocumentIndexRun.objects.filter(pk=run.pk).update(run_after=later)
        result = functions._why_not_claimed(run.pk)
        self.assertEqual(result["state"], "wait")
        self.assertEqual(datetime.datetime.fromisoformat(result["until"]), later)

    def test_a_run_working_elsewhere_is_rechecked_later(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        result = functions._why_not_claimed(run.pk)
        self.assertEqual(result["state"], "wait")


class AttemptTests(TestCase):
    def test_a_successful_attempt(self):
        run = enqueue_index(make_document())
        with mock.patch(INDEX, return_value=outcome(5)):
            self.assertEqual(functions._attempt(run.pk, False), {"state": "succeeded", "chunks": 5})

    def test_a_temporary_failure_says_when_to_come_back(self):
        run = enqueue_index(make_document())
        with mock.patch(INDEX, side_effect=IndexingError("time_budget", retryable=True)):
            result = functions._attempt(run.pk, False)
        self.assertEqual(result["state"], "retry")
        self.assertGreater(datetime.datetime.fromisoformat(result["until"]), timezone.now())

    def test_a_permanent_failure_is_finished(self):
        run = enqueue_index(make_document())
        with mock.patch(INDEX, side_effect=IndexingError("no_text")):
            result = functions._attempt(run.pk, False)
        self.assertEqual(result, {"state": "failed", "code": "no_text"})
        self.assertIn(result["state"], functions.FINISHED)

    def test_a_retried_step_takes_back_the_run_its_dead_predecessor_left(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        started = timezone.now() - datetime.timedelta(minutes=2)
        make_old(run.pk, run_after=False, started_at=started)
        with mock.patch(INDEX, return_value=outcome(2)):
            self.assertEqual(functions._attempt(run.pk, True)["state"], "succeeded")

    def test_a_first_attempt_does_not_take_over_a_run_that_may_be_alive(self):
        run = enqueue_index(make_document())
        claim_run(run.pk)
        started = timezone.now() - datetime.timedelta(minutes=2)
        make_old(run.pk, run_after=False, started_at=started)
        with mock.patch(INDEX, return_value=outcome(2)) as index:
            self.assertEqual(functions._attempt(run.pk, False)["state"], "wait")
        index.assert_not_called()


class SweepTests(TestCase):
    def test_finds_orphans_and_stamps_the_hour(self):
        run = enqueue_index(make_document())
        make_old(run.pk)
        found = functions._find_orphans()
        self.assertEqual(found["run_ids"], [run.pk])
        self.assertEqual(len(found["hour"]), 10)

import datetime
from unittest import mock

from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from apps.ai.client import use_client
from apps.ai.exceptions import AIBlockedError, AITransientError
from apps.ai.fake import FakeAIClient
from apps.notifications.client import inngest_client
from apps.tickets import functions
from apps.tickets.events import TICKET_TRIAGE_REQUESTED, request_triage
from apps.tickets.models import AnalysisStatus, TicketAIAnalysis
from apps.tickets.triage_queue import claim_analysis, enqueue_analysis

from .helpers import make_ticket, reply

NO_SECTION = reply(cited_passages=[], no_relevant_section=True)


def queued():
    return enqueue_analysis(make_ticket())


class WhyNotClaimedTests(TestCase):
    def test_a_missing_analysis_is_gone(self):
        self.assertEqual(functions._why_not_claimed(999999), {"state": "gone"})

    def test_finished_analyses_are_reported_as_finished(self):
        ticket = make_ticket()
        for status, expected in [
            (AnalysisStatus.SUCCEEDED, {"state": "succeeded"}),
            (AnalysisStatus.SKIPPED, {"state": "skipped"}),
        ]:
            with self.subTest(status=status):
                analysis = TicketAIAnalysis.objects.create(ticket=ticket, status=status)
                self.assertEqual(functions._why_not_claimed(analysis.pk), expected)
                self.assertIn(expected["state"], functions.FINISHED)

    def test_a_failed_analysis_reports_its_code(self):
        analysis = TicketAIAnalysis.objects.create(ticket=make_ticket(), status=AnalysisStatus.FAILED, error_code="blocked")
        self.assertEqual(functions._why_not_claimed(analysis.pk), {"state": "failed", "code": "blocked"})

    def test_an_analysis_that_is_not_due_waits_until_it_is(self):
        analysis = queued()
        later = timezone.now() + datetime.timedelta(hours=1)
        TicketAIAnalysis.objects.filter(pk=analysis.pk).update(run_after=later)

        result = functions._why_not_claimed(analysis.pk)

        self.assertEqual(result["state"], "wait")
        self.assertEqual(datetime.datetime.fromisoformat(result["until"]), later)

    def test_an_analysis_working_elsewhere_is_rechecked_later(self):
        analysis = claim_analysis(queued().pk)
        self.assertEqual(functions._why_not_claimed(analysis.pk)["state"], "wait")


class AttemptTests(TestCase):
    def attempt(self, analysis_id, *responses, retrying=False):
        self.client = FakeAIClient(responses=list(responses))
        with use_client(self.client):
            return functions._attempt(analysis_id, retrying)

    def test_a_successful_attempt(self):
        self.assertEqual(self.attempt(queued().pk, NO_SECTION), {"state": "succeeded"})

    def test_a_temporary_failure_says_when_to_come_back(self):
        result = self.attempt(queued().pk, AITransientError("quota", code="http_429"))
        self.assertEqual((result["state"], result["code"]), ("retry", "http_429"))
        self.assertGreater(datetime.datetime.fromisoformat(result["until"]), timezone.now())

    def test_a_permanent_failure_is_finished(self):
        result = self.attempt(queued().pk, AIBlockedError("declined"))
        self.assertEqual(result, {"state": "failed", "code": "blocked"})
        self.assertIn(result["state"], functions.FINISHED)

    def test_a_retried_step_takes_back_the_analysis_its_dead_predecessor_left(self):
        analysis = claim_analysis(queued().pk)
        started = timezone.now() - datetime.timedelta(minutes=2)
        TicketAIAnalysis.objects.filter(pk=analysis.pk).update(started_at=started)

        result = self.attempt(analysis.pk, NO_SECTION, retrying=True)

        self.assertEqual(result["state"], "succeeded")

    @override_settings(AI_REQUEST_TIMEOUT_SECONDS=60, GEMINI_FALLBACK_MODELS=[])
    def test_a_first_attempt_does_not_take_over_an_analysis_that_may_be_alive(self):
        analysis = claim_analysis(queued().pk)
        started = timezone.now() - datetime.timedelta(minutes=2)
        TicketAIAnalysis.objects.filter(pk=analysis.pk).update(started_at=started)

        result = self.attempt(analysis.pk, NO_SECTION)

        self.assertEqual(result["state"], "wait")
        self.assertEqual(self.client.calls, [])


class SweepTests(TestCase):
    def test_finds_orphans_and_stamps_the_hour(self):
        orphan = queued()
        TicketAIAnalysis.objects.filter(pk=orphan.pk).update(run_after=timezone.now() - datetime.timedelta(minutes=10))
        queued()

        found = functions._find_orphans()

        self.assertEqual(found["analysis_ids"], [orphan.pk])
        self.assertEqual(len(found["hour"]), 10)


class RequestTriageTests(SimpleTestCase):
    @override_settings(AI_TRIAGE_ENABLED=False)
    def test_nothing_is_sent_while_ai_triage_is_off(self):
        with mock.patch.object(inngest_client, "send_sync") as send:
            self.assertFalse(request_triage(1))
        send.assert_not_called()

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_the_event_names_the_analysis(self):
        with mock.patch.object(inngest_client, "send_sync") as send:
            self.assertTrue(request_triage(7))

        event = send.call_args.args[0]
        self.assertEqual(
            (event.name, event.id, event.data),
            (TICKET_TRIAGE_REQUESTED, "ticket-triage-analysis-7", {"analysis_id": 7}),
        )

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_an_unreachable_inngest_is_logged_not_raised(self):
        with mock.patch.object(inngest_client, "send_sync", side_effect=RuntimeError("down")):
            with self.assertLogs("apps.tickets.events", "ERROR"):
                self.assertFalse(request_triage(7))

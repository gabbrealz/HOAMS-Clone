from unittest import mock

from django.db import DatabaseError
from django.test import TestCase, override_settings

from apps.notifications.client import inngest_client
from apps.tickets.models import AnalysisStatus, ConcernTicket, TicketAIAnalysis
from apps.tickets.services import create_ticket

from .helpers import CONCERN, make_resident

REQUEST = "apps.tickets.triage_queue.request_triage"


class SubmissionTests(TestCase):
    def submit(self):
        return create_ticket(resident=make_resident(), data={"description": CONCERN})

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_a_submitted_ticket_is_queued_for_analysis(self):
        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            ticket = self.submit()

        analysis = ticket.ai_analyses.get()
        self.assertEqual(analysis.status, AnalysisStatus.PENDING)
        self.assertIsNone(analysis.requested_by)
        request.assert_called_once_with(analysis.pk)

    @override_settings(AI_TRIAGE_ENABLED=False)
    def test_with_the_ai_off_the_ticket_is_recorded_as_skipped(self):
        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            ticket = self.submit()

        self.assertEqual(ticket.ai_analyses.get().status, AnalysisStatus.SKIPPED)
        request.assert_not_called()

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_a_problem_saving_the_analysis_never_fails_the_submission(self):
        with mock.patch.object(TicketAIAnalysis.objects, "create", side_effect=DatabaseError("down")):
            with self.assertLogs("apps.tickets.triage_queue", "ERROR"):
                ticket = self.submit()

        self.assertTrue(ConcernTicket.objects.filter(pk=ticket.pk).exists())
        self.assertEqual(ticket.ai_analyses.count(), 0)

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_an_unreachable_inngest_never_fails_the_submission(self):
        with mock.patch.object(inngest_client, "send_sync", side_effect=RuntimeError("down")):
            with self.assertLogs("apps.tickets.events", "ERROR"), self.captureOnCommitCallbacks(execute=True):
                ticket = self.submit()

        self.assertTrue(ConcernTicket.objects.filter(pk=ticket.pk).exists())
        self.assertEqual(ticket.ai_analyses.get().status, AnalysisStatus.PENDING)

import io

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from apps.ai.client import use_client
from apps.ai.fake import FakeAIClient
from apps.documents.tests.helpers import make_document
from apps.tickets.models import AnalysisStatus, TicketAIAnalysis

from .helpers import index_passage, make_ticket, reply


class AnalyzeTicketCommandTests(TestCase):
    def setUp(self):
        self.client = FakeAIClient(responses=[reply()])
        self.ticket = make_ticket()
        index_passage(make_document(), self.client)

    def run_command(self, *args, client=None):
        out = io.StringIO()
        with use_client(client or self.client):
            call_command("analyze_ticket", *args, stdout=out)
        return out.getvalue()

    def test_by_default_it_shows_the_suggestion_and_writes_nothing(self):
        output = self.run_command(str(self.ticket.pk))

        self.assertIn("category=noise, priority=medium, confidence=high", output)
        self.assertIn("CITED", output)
        self.assertEqual(TicketAIAnalysis.objects.count(), 0)
        self.ticket.refresh_from_db()
        self.assertIsNone(self.ticket.ai_suggested_category)

    def test_a_ticket_can_be_named_by_its_code(self):
        self.assertIn(self.ticket.ticket_code, self.run_command(self.ticket.ticket_code))

    def test_show_prompt_prints_what_the_model_was_sent(self):
        output = self.run_command(str(self.ticket.pk), "--show-prompt")
        self.assertIn("Content for Quiet hours", output)
        self.assertIn("- noise:", output)

    def test_save_records_the_run_and_the_ticket_fields(self):
        self.run_command(str(self.ticket.pk), "--save")

        analysis = TicketAIAnalysis.objects.get()
        self.assertEqual((analysis.status, analysis.attempts), (AnalysisStatus.SUCCEEDED, 1))
        self.assertIsNone(analysis.requested_by)
        self.assertEqual(analysis.retrieved_chunks.count(), 1)
        self.ticket.refresh_from_db()
        self.assertEqual(self.ticket.ai_suggested_category.slug, "noise")

    def test_save_refuses_while_an_analysis_is_active_and_makes_no_request(self):
        TicketAIAnalysis.objects.create(ticket=self.ticket, status=AnalysisStatus.PENDING)

        with self.assertRaises(CommandError):
            self.run_command(str(self.ticket.pk), "--save")

        self.assertEqual(self.client.calls, [])

    def test_an_unknown_ticket_is_an_error(self):
        with self.assertRaises(CommandError):
            self.run_command("999999")

    def test_an_unusable_reply_is_an_error_and_saves_nothing(self):
        client = FakeAIClient(responses=["not json"])

        with self.assertRaisesMessage(CommandError, "invalid_reply"):
            self.run_command(str(self.ticket.pk), "--save", client=client)

        self.assertEqual(TicketAIAnalysis.objects.count(), 0)

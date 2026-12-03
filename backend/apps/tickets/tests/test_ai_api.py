from unittest import mock

from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.common.throttling import TicketAIRerunThrottle
from apps.documents.tests.helpers import make_document
from apps.tickets.models import AnalysisStatus, TicketAIAnalysis, TicketAIAnalysisChunk, TicketCategory

from .helpers import CONCERN, make_chunk, make_resident, make_staff, make_ticket

REQUEST = "apps.tickets.services.request_triage"


def succeeded_run(ticket, *, cited=(), other=()):
    """A finished analysis that suggested noise / medium, with the given passages cited or only retrieved."""
    run = TicketAIAnalysis.objects.create(
        ticket=ticket,
        status=AnalysisStatus.SUCCEEDED,
        suggested_category=TicketCategory.objects.get(slug="noise"),
        suggested_priority="medium",
        summary="A dog barks at night.",
        confidence="high",
        finished_at=timezone.now(),
    )
    passages = [(chunk, True) for chunk in cited] + [(chunk, False) for chunk in other]
    for rank, (chunk, was_cited) in enumerate(passages, start=1):
        TicketAIAnalysisChunk.objects.create(
            analysis=run,
            chunk=chunk,
            section_ref=chunk.section_ref,
            section_title=chunk.section_title,
            rank=rank,
            similarity=0.71234,
            was_cited=was_cited,
        )
    return run


class AIAPITestCase(TestCase):
    def setUp(self):
        self.staff = make_staff()
        self.resident = make_resident()
        self.ticket = make_ticket(resident=self.resident)
        self.api = APIClient()

    def get_detail(self, user):
        self.api.force_authenticate(user)
        return self.api.get(reverse("tickets:ticket-detail", args=[self.ticket.pk]))

    def block(self):
        return self.get_detail(self.staff).data["ai_suggestion"]


class SuggestionBlockTests(AIAPITestCase):
    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_a_ticket_with_no_analysis_says_none(self):
        self.assertEqual(
            self.block(), {"status": "none", "error_code": "", "can_rerun": True, "result": None}
        )

    @override_settings(AI_TRIAGE_ENABLED=False)
    def test_a_rerun_is_not_offered_while_ai_is_off(self):
        self.assertFalse(self.block()["can_rerun"])

    def test_the_result_lists_only_the_passages_the_model_relied_on(self):
        document = make_document("MVA Handbook")
        succeeded_run(
            self.ticket,
            cited=[make_chunk(document, index=0, ref="Quiet hours")],
            other=[make_chunk(document, index=1, ref="Parking")],
        )

        block = self.block()

        self.assertEqual(block["status"], "succeeded")
        result = block["result"]
        self.assertEqual(
            (result["category"], result["category_display"], result["priority"], result["priority_display"]),
            ("noise", "Noise", "medium", "Medium"),
        )
        self.assertEqual((result["confidence"], result["no_relevant_section"]), ("high", False))
        self.assertEqual(result["summary"], "A dog barks at night.")
        self.assertEqual(
            result["passages"],
            [
                {
                    "section_ref": "Quiet hours",
                    "section_title": "Quiet hours",
                    "document_id": document.pk,
                    "document_title": "MVA Handbook",
                    "similarity": 0.712,
                }
            ],
        )

    def test_the_suggestion_does_not_fill_the_staff_owned_fields(self):
        succeeded_run(self.ticket)
        data = self.get_detail(self.staff).data
        self.assertEqual((data["category"], data["priority"]), ("", ""))

    def test_a_replaced_passage_keeps_its_section_but_not_its_document(self):
        chunk = make_chunk(make_document("MVA Handbook"))
        succeeded_run(self.ticket, cited=[chunk])
        chunk.delete()

        passage = self.block()["result"]["passages"][0]

        self.assertEqual(passage["section_ref"], "Quiet hours")
        self.assertEqual((passage["document_id"], passage["document_title"]), (None, ""))

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_a_rerun_in_progress_shows_its_state_and_keeps_the_last_good_result(self):
        succeeded_run(self.ticket)
        TicketAIAnalysis.objects.create(ticket=self.ticket, status=AnalysisStatus.PENDING)

        block = self.block()

        self.assertEqual((block["status"], block["can_rerun"]), ("pending", False))
        self.assertEqual(block["result"]["category"], "noise")

    @override_settings(AI_TRIAGE_ENABLED=True)
    def test_a_failed_rerun_shows_its_code_and_keeps_the_last_good_result(self):
        succeeded_run(self.ticket)
        TicketAIAnalysis.objects.create(
            ticket=self.ticket, status=AnalysisStatus.FAILED, error_code="blocked", finished_at=timezone.now()
        )

        block = self.block()

        self.assertEqual((block["status"], block["error_code"], block["can_rerun"]), ("failed", "blocked", True))
        self.assertEqual(block["result"]["summary"], "A dog barks at night.")

    def test_a_skipped_analysis_has_no_result(self):
        TicketAIAnalysis.objects.create(ticket=self.ticket, status=AnalysisStatus.SKIPPED)
        block = self.block()
        self.assertEqual((block["status"], block["result"]), ("skipped", None))

    def test_a_resident_never_sees_ai_output(self):
        succeeded_run(self.ticket)

        data = self.get_detail(self.resident.user).data

        self.assertEqual(data["id"], self.ticket.pk)
        self.assertEqual([name for name in data if name.startswith("ai_")], [])

    def test_the_list_has_no_ai_block(self):
        succeeded_run(self.ticket)
        self.api.force_authenticate(self.staff)

        response = self.api.get(reverse("tickets:ticket-list"))

        self.assertNotIn("ai_suggestion", response.data["results"][0])


@override_settings(AI_TRIAGE_ENABLED=True)
class RerunEndpointTests(AIAPITestCase):
    def rerun(self, user=None, ticket_id=None):
        self.api.force_authenticate(user or self.staff)
        return self.api.post(reverse("tickets:ticket-ai-analysis", args=[ticket_id or self.ticket.pk]))

    def test_a_rerun_is_queued_and_the_event_sent_after_the_commit(self):
        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            response = self.rerun()

        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.data["ai_suggestion"]["status"], "pending")
        analysis = TicketAIAnalysis.objects.get()
        self.assertEqual(analysis.requested_by, self.staff)
        request.assert_called_once_with(analysis.pk)

    def test_a_rerun_while_one_is_active_returns_it_and_queues_nothing(self):
        TicketAIAnalysis.objects.create(ticket=self.ticket, status=AnalysisStatus.RUNNING)

        with mock.patch(REQUEST) as request, self.captureOnCommitCallbacks(execute=True):
            response = self.rerun()

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["ai_suggestion"]["status"], "running")
        self.assertEqual(TicketAIAnalysis.objects.count(), 1)
        request.assert_not_called()

    def test_a_finished_analysis_does_not_stop_a_new_one(self):
        succeeded_run(self.ticket)

        with mock.patch(REQUEST), self.captureOnCommitCallbacks(execute=True):
            response = self.rerun()

        self.assertEqual(response.status_code, 202)
        self.assertEqual(TicketAIAnalysis.objects.count(), 2)

    @override_settings(AI_TRIAGE_ENABLED=False)
    def test_it_is_refused_while_ai_is_off(self):
        response = self.rerun()

        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.data["error"]["code"], "ai_triage_disabled")
        self.assertEqual(TicketAIAnalysis.objects.count(), 0)

    def test_a_resident_cannot_ask_for_one(self):
        response = self.rerun(self.resident.user)

        self.assertEqual(response.status_code, 403)
        self.assertEqual(TicketAIAnalysis.objects.count(), 0)

    def test_an_unknown_ticket_is_a_404(self):
        self.assertEqual(self.rerun(ticket_id=999999).status_code, 404)

    def test_it_has_its_own_limit(self):
        limits = {"ticket_ai_rerun": "2/hour"}

        with mock.patch.object(TicketAIRerunThrottle, "THROTTLE_RATES", limits), mock.patch(REQUEST):
            codes = [self.rerun().status_code for _ in range(3)]
            blocked = self.rerun()

        self.assertEqual(codes, [202, 200, 429])
        self.assertEqual(blocked.data["error"]["code"], "throttled")
        self.assertGreater(blocked.data["error"]["details"]["retry_after"], 0)

    def test_the_request_is_audit_logged_without_the_ticket_text(self):
        with mock.patch(REQUEST), self.assertLogs("audit", "INFO") as logs:
            self.rerun()

        line = next(line for line in logs.output if "ai_analysis_requested" in line)
        self.assertIn(f"staff_user_id={self.staff.pk}", line)
        self.assertIn(f"ticket_id={self.ticket.pk}", line)
        self.assertIn("queued=True", line)
        self.assertNotIn(CONCERN, line)

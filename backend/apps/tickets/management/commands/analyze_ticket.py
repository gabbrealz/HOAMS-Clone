"""Run AI triage on one existing ticket, to see what the model suggests and to tune the prompt.

    python manage.py analyze_ticket 42
    python manage.py analyze_ticket TKT-20261201-ABCDEFGHJKLM --show-prompt
    python manage.py analyze_ticket 42 --save

Nothing is written unless --save is given. Each run makes one embedding request and one generation
request to Gemini, whether or not AI_TRIAGE_ENABLED is set. --save records the run the way the worker
will, so it also replaces the ticket's ai_* fields.
"""

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from django.utils.text import Truncator

from apps.ai.exceptions import AIError
from apps.tickets import prompts, triage
from apps.tickets.models import AnalysisStatus, ConcernTicket, TicketAIAnalysis, TicketCategory


class Command(BaseCommand):
    help = "Run AI triage on one ticket and show the suggestion. Writes nothing without --save."

    def add_arguments(self, parser):
        parser.add_argument("ticket", help="The ticket's id or its ticket code.")
        parser.add_argument("--show-prompt", action="store_true", help="Also print the system prompt and prompt that were sent.")
        parser.add_argument("--save", action="store_true", help="Record the run and the ticket's ai_* fields.")

    def handle(self, *args, **options):
        ticket = self._find(options["ticket"])
        active = TicketAIAnalysis.objects.filter(
            ticket=ticket, status__in=[AnalysisStatus.PENDING, AnalysisStatus.RUNNING]
        )
        if options["save"] and active.exists():
            raise CommandError("This ticket already has a pending or running analysis.")

        started_at = timezone.now()
        try:
            inp = triage.load_ticket_input(ticket)
            outcome = triage.perform(inp)
        except (AIError, triage.TriageError) as exc:
            raise CommandError(f"[{exc.code}] {exc}") from exc

        self._report(ticket, outcome)
        if options["show_prompt"]:
            categories = list(TicketCategory.objects.filter(is_active=True))
            self.stdout.write("\n--- system ---\n" + prompts.build_system(categories))
            self.stdout.write("\n--- prompt ---\n" + prompts.build_prompt(inp.text, outcome.passages))

        if options["save"]:
            with transaction.atomic():
                analysis = TicketAIAnalysis.objects.create(
                    ticket=ticket, status=AnalysisStatus.RUNNING, attempts=1, started_at=started_at
                )
                triage.store_outcome(analysis, outcome)
            self.stdout.write(self.style.SUCCESS(f"\nSaved as analysis {analysis.pk}."))

    def _find(self, ref):
        lookup = {"pk": int(ref)} if ref.isdigit() else {"ticket_code": ref}
        ticket = ConcernTicket.objects.select_related("category").filter(**lookup).first()
        if ticket is None:
            raise CommandError(f"No ticket matches {ref!r}.")
        return ticket

    def _report(self, ticket, outcome):
        category = outcome.category.slug if outcome.category else "none"
        staff_category = ticket.category.slug if ticket.category else "-"
        description = Truncator(" ".join(ticket.description.split())).chars(200)

        self.stdout.write(f"Ticket {ticket.ticket_code} (id {ticket.pk}, {ticket.status})")
        self.stdout.write(f"  {description}")
        self.stdout.write(f"  Staff set: category={staff_category}, priority={ticket.priority or '-'}\n")
        self.stdout.write(self.style.SUCCESS(
            f"Suggested: category={category}, priority={outcome.priority}, confidence={outcome.confidence}"
        ))
        self.stdout.write(f"Summary: {outcome.summary}")
        self.stdout.write(f"No relevant section: {'yes' if outcome.no_relevant_section else 'no'}\n")

        self.stdout.write("Retrieved passages (best first):")
        for rank, passage in enumerate(outcome.passages, start=1):
            cited = "CITED" if passage.chunk_id in outcome.cited_chunk_ids else "     "
            self.stdout.write(
                f"{rank:>3}  {passage.similarity:.3f}  {cited}  {passage.document_title} > {passage.section_ref}"
            )
        if not outcome.passages:
            self.stdout.write("    (none cleared the cutoffs)")

        self.stdout.write(
            f"\ngeneration={outcome.generation_model} embedding={outcome.embedding_model} "
            f"prompt_tokens={outcome.prompt_tokens} completion_tokens={outcome.completion_tokens}"
        )

"""Search the indexed documents from the command line, to see what retrieval returns and tune it.

    python manage.py search_documents "maingay yung kapitbahay hanggang madaling araw"
    python manage.py search_documents "dog barking all night" --candidates 20 --margin 0.15

It lists the nearest passages with their similarity and marks the ones the cutoffs would keep.
Each call makes one embedding request to Gemini. Tune RAG_MIN_SIMILARITY and
RAG_SIMILARITY_MARGIN from what this shows for real tickets.
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.utils.text import Truncator

from apps.ai.client import get_client
from apps.ai.exceptions import AIError
from apps.documents.retrieval import apply_cutoffs, nearest_passages


class Command(BaseCommand):
    help = "Show the passages retrieval finds for a piece of text."

    def add_arguments(self, parser):
        parser.add_argument("query", help="The text to search for, e.g. a ticket description.")
        parser.add_argument("--candidates", type=int, default=12, help="How many nearest passages to list.")
        parser.add_argument("--top-k", type=int, help="Passages kept at most. Default: RAG_TOP_K.")
        parser.add_argument("--min-similarity", type=float, help="The floor. Default: RAG_MIN_SIMILARITY.")
        parser.add_argument("--margin", type=float, help="How far below the best a passage may be. Default: RAG_SIMILARITY_MARGIN.")

    def handle(self, *args, **options):
        top_k = options["top_k"] or settings.RAG_TOP_K
        floor = settings.RAG_MIN_SIMILARITY if options["min_similarity"] is None else options["min_similarity"]
        margin = settings.RAG_SIMILARITY_MARGIN if options["margin"] is None else options["margin"]

        try:
            client = get_client()
            vector = client.embed_query(options["query"])
        except AIError as exc:
            raise CommandError(f"Could not embed the query ({exc.code}): {exc}") from exc

        nearest = nearest_passages(vector, limit=max(options["candidates"], top_k), embedding_model=client.embedding_model)
        if not nearest:
            raise CommandError(f"No indexed passages for the embedding model {client.embedding_model!r}.")

        kept = {p.chunk_id for p in apply_cutoffs(nearest[:top_k], min_similarity=floor, margin=margin)}
        self.stdout.write(f"model={client.embedding_model} top_k={top_k} floor={floor} margin={margin}\n")
        for rank, passage in enumerate(nearest, start=1):
            line = f"{rank:>2}  {passage.similarity:.3f}  {passage.document_title} > {passage.section_ref}"
            if passage.chunk_id in kept:
                self.stdout.write(self.style.SUCCESS(f"KEPT {line}"))
            else:
                self.stdout.write(f"     {line}")
            self.stdout.write(f"          {Truncator(' '.join(passage.content.split())).chars(140)}")
        self.stdout.write(f"\n{len(kept)} kept of {len(nearest)} listed.")

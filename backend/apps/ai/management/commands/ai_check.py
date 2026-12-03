"""Smoke test and diagnostics for the Gemini setup. Makes a handful of small API calls.

    python manage.py ai_check                       # embeddings, then two generation probes
    python manage.py ai_check --list-models         # which models this key can use, then exit
    python manage.py ai_check --model A --model B   # probe several generation models in one run
    python manage.py ai_check --thinking low        # override the thinking level for the probes

It checks that the key works, that the embedding model returns vectors of the size the
`document_chunks` table expects, and that generation works both as plain text and as
structured JSON. Each generation probe is timed and reported separately, so a failure shows
whether the problem is the model, the thinking level, or structured output. It also prints how
similar a relevant and an unrelated passage are to a sample complaint, the first data point
for choosing RAG_MIN_SIMILARITY.
"""

import json
import time

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.ai.client import DocumentText, build_client
from apps.ai.exceptions import AIError

SAMPLE_COMPLAINT = "My neighbor's dog barks all night and I can't sleep."
RELEVANT_PASSAGE = DocumentText(
    "Quiet hours",
    "Residents shall keep noise, including animal noise, to a minimum between 10:00 pm and 6:00 am.",
)
UNRELATED_PASSAGE = DocumentText(
    "Swimming pool",
    "The community swimming pool is open daily from 8:00 am to 8:00 pm. Guests must be accompanied by a resident.",
)

SYSTEM = "You classify homeowners-association concerns."
SCHEMA = {
    "type": "object",
    "properties": {
        "category": {"type": "string", "enum": ["noise", "parking", "other"]},
        "summary": {"type": "string"},
    },
    "required": ["category", "summary"],
}


class Command(BaseCommand):
    help = "Smoke-test and diagnose the Gemini setup (embeddings, plain and structured generation)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--model", action="append", default=[], metavar="MODEL",
            help="Generation model to probe instead of GEMINI_GENERATION_MODEL. Repeatable.",
        )
        parser.add_argument(
            "--thinking",
            help="Thinking level for the probes (low, medium, high; not every model accepts minimal). "
                 "Pass an empty string for the model's own default.",
        )
        parser.add_argument("--list-models", action="store_true", help="List models usable with generateContent, then exit.")

    def handle(self, *args, **options):
        try:
            clients = [
                build_client(generation_model=model, thinking_level=options["thinking"])
                for model in (options["model"] or [None])
            ]
        except AIError as exc:
            raise CommandError(f"[{exc.code}] {exc}") from exc
        first = clients[0]

        if options["list_models"]:
            self._list_models(first)
            return

        self.stdout.write(f"Embedding model: {first.embedding_model}")
        self.stdout.write(f"Timeout: {first.timeout_seconds}s")
        self._check_embeddings(first)

        summary = []
        for client in clients:
            self.stdout.write(f"\nGeneration model: {client.generation_model}   "
                              f"thinking: {client.thinking_level or '(model default)'}")
            summary.append((client.generation_model, self._check_generation(client)))

        if len(clients) > 1:
            self.stdout.write("\nSummary:")
            for model, results in summary:
                self.stdout.write(f"  {model}: " + ", ".join(f"{label} {'OK' if ok else 'FAILED'}" for label, ok in results.items()))
        if any(not ok for _, results in summary for ok in results.values()):
            raise CommandError("Some generation probes failed. See the lines above for the error and timing of each.")

    def _list_models(self, client):
        try:
            names = client.list_generation_models()
        except AIError as exc:
            raise CommandError(f"[{exc.code}] {exc}") from exc
        self.stdout.write(f"{len(names)} models support generateContent for this key. Gemini ones:")
        for name in names:
            if name.startswith("gemini"):
                self.stdout.write(f"  {name}")

    def _check_embeddings(self, client):
        try:
            query = client.embed_query(SAMPLE_COMPLAINT)
            relevant, unrelated = client.embed_documents([RELEVANT_PASSAGE, UNRELATED_PASSAGE])
        except AIError as exc:
            raise CommandError(f"Embeddings failed: [{exc.code}] {exc}") from exc
        self.stdout.write(self.style.SUCCESS(
            f"Embeddings OK: {len(query)} dimensions (table expects {settings.EMBEDDING_DIMENSIONS})."
        ))
        self.stdout.write(f"  similarity to relevant passage:  {_cosine(query, relevant):.3f}")
        self.stdout.write(f"  similarity to unrelated passage: {_cosine(query, unrelated):.3f}")

    def _check_generation(self, client) -> dict[str, bool]:
        probes = (
            ("plain text", {"prompt": f"In one short sentence, what kind of concern is this? {SAMPLE_COMPLAINT}"}),
            ("structured JSON", {"prompt": f"Concern: {SAMPLE_COMPLAINT}", "response_schema": SCHEMA}),
        )
        results: dict[str, bool] = {}
        for label, kwargs in probes:
            started = time.monotonic()
            try:
                result = client.generate(system=SYSTEM, **kwargs)
                if "response_schema" in kwargs:
                    json.loads(result.text)
            except AIError as exc:
                results[label] = False
                elapsed = time.monotonic() - started
                self.stdout.write(self.style.ERROR(f"  {label}: FAILED after {elapsed:.1f}s [{exc.code}] {str(exc)[:160]}"))
                continue
            except json.JSONDecodeError as exc:
                results[label] = False
                self.stdout.write(self.style.ERROR(f"  {label}: reply was not valid JSON: {exc}"))
                continue
            results[label] = True
            elapsed = time.monotonic() - started
            self.stdout.write(self.style.SUCCESS(
                f"  {label}: OK in {elapsed:.1f}s (tokens: prompt={result.prompt_tokens}, completion={result.completion_tokens})"
            ))
            self.stdout.write(f"    {result.text.strip()[:200]}")
        return results


def _cosine(a, b) -> float:
    # Both vectors are unit length, so the dot product is the cosine similarity.
    return sum(x * y for x, y in zip(a, b))

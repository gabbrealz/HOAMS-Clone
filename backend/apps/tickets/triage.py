"""
AI triage of one ticket: find the relevant handbook passages, ask Gemini to suggest a category, a
priority and a summary, check the answer, and store it as a suggestion for staff.

    perform(ticket_input)         does the work and returns a checked outcome. It writes nothing.
    store_outcome(analysis, ...)  saves an outcome on an analysis row and on the ticket's ai_* fields

Queueing, retries and recording failures belong to the worker that calls these.

Photos are not used yet. The seams for them are TicketInput.images (sent with the request),
load_images (where attachments are read) and build_query (where a description of them joins the
retrieval query).
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass

from django.db import transaction
from django.utils import timezone

from apps.ai.client import AIClient, ImageInput, get_client
from apps.documents.models import DocumentChunk
from apps.documents.retrieval import Passage, retrieve

from . import prompts
from .models import (
    AnalysisStatus,
    ConcernTicket,
    Confidence,
    Priority,
    TicketAIAnalysis,
    TicketAIAnalysisChunk,
    TicketCategory,
)

audit_logger = logging.getLogger("audit")

MAX_SUMMARY_CHARS = 1000


class TriageError(Exception):
    """The model answered, but not with something usable. `code` is stored on the run."""

    def __init__(self, code: str, message: str = "", *, retryable: bool = False):
        super().__init__(message or code)
        self.code = code
        self.retryable = retryable


@dataclass(frozen=True)
class TicketInput:
    text: str
    images: tuple[ImageInput, ...] = ()


@dataclass(frozen=True)
class Reply:
    """The model's answer once checked. `category` is a slug, or None for "none fits"."""

    summary: str
    category: str | None
    priority: str
    confidence: str
    cited: list[int]  # 1-based positions in the passage list shown to the model
    no_relevant_section: bool


@dataclass
class TriageOutcome:
    category: TicketCategory | None
    priority: str
    summary: str
    confidence: str
    no_relevant_section: bool
    passages: list[Passage]  # everything retrieved, best first
    cited_chunk_ids: set[int]
    embedding_model: str
    generation_model: str
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


# ------------------------------------------------------------------ input


def load_ticket_input(ticket: ConcernTicket) -> TicketInput:
    return TicketInput(text=ticket.description, images=load_images(ticket))


def load_images(ticket: ConcernTicket) -> tuple[ImageInput, ...]:
    """Photos are not sent yet.

    To add them: read the files the resident attached at submission (attachments with no update),
    strip EXIF and GPS data, describe them with one generation call, and pass the description to
    build_query.
    """
    return ()


def build_query(text: str, image_description: str = "") -> str:
    return f"{text}\n\n{image_description}".strip() if image_description else text


# ------------------------------------------------------------------ the work


def perform(inp: TicketInput, *, client: AIClient | None = None) -> TriageOutcome:
    """Retrieve, ask the model, check the answer. Raises AIError, or TriageError for a bad answer."""
    client = client or get_client()
    categories = list(TicketCategory.objects.filter(is_active=True))

    retrieval = retrieve(build_query(inp.text), client=client)
    passages = retrieval.passages

    result = client.generate(
        system=prompts.build_system(categories),
        prompt=prompts.build_prompt(inp.text, passages),
        images=inp.images,
        response_schema=prompts.build_schema([category.slug for category in categories]),
    )
    reply = validate_reply(result.text, {category.slug for category in categories}, len(passages))

    by_slug = {category.slug: category for category in categories}
    return TriageOutcome(
        category=by_slug.get(reply.category) if reply.category else None,
        priority=reply.priority,
        summary=reply.summary,
        confidence=reply.confidence,
        no_relevant_section=reply.no_relevant_section,
        passages=passages,
        cited_chunk_ids={passages[number - 1].chunk_id for number in reply.cited},
        embedding_model=retrieval.embedding_model,
        generation_model=result.model,
        prompt_tokens=result.prompt_tokens,
        completion_tokens=result.completion_tokens,
    )


def validate_reply(text: str, slugs: set[str], passage_count: int) -> Reply:
    """Check the model's JSON. A wrong enum value is an error; a bad citation is simply dropped.

    Model output is not deterministic, so an unusable answer is worth another attempt.
    """

    def bad(why: str) -> TriageError:
        return TriageError("invalid_reply", why, retryable=True)

    try:
        data = json.loads(text)
    except ValueError as exc:
        raise bad("The reply was not valid JSON.") from exc
    if not isinstance(data, dict):
        raise bad("The reply was not a JSON object.")

    category = data.get("category")
    if category == prompts.NO_CATEGORY:
        category = None
    elif not isinstance(category, str) or category not in slugs:
        raise bad(f"Unknown category {category!r}.")

    priority, confidence = data.get("priority"), data.get("confidence")
    if priority not in Priority.values:
        raise bad(f"Unknown priority {priority!r}.")
    if confidence not in Confidence.values:
        raise bad(f"Unknown confidence {confidence!r}.")

    summary = data.get("summary")
    if not isinstance(summary, str) or not summary.strip():
        raise bad("The summary was empty.")
    summary = " ".join(summary.split())[:MAX_SUMMARY_CHARS]

    raw = data.get("cited_passages")
    cited: list[int] = []
    for number in raw if isinstance(raw, list) else []:
        valid = isinstance(number, int) and not isinstance(number, bool) and 1 <= number <= passage_count
        if valid and number not in cited:
            cited.append(number)

    # "None applies" and "these apply" cannot both be true. Saying none applies wins, and citing
    # nothing means nothing applied.
    no_relevant = bool(data.get("no_relevant_section")) or not cited
    if no_relevant:
        cited = []

    return Reply(summary, category, priority, confidence, cited, no_relevant)


# ------------------------------------------------------------------ storing


def store_outcome(analysis: TicketAIAnalysis, outcome: TriageOutcome) -> TicketAIAnalysis:
    """Save a finished outcome as the analysis result, and mirror it onto the ticket's ai_* fields."""
    # A passage can be replaced by a re-index while the model works. Keep its snapshot, drop the link.
    existing = set(
        DocumentChunk.objects.filter(pk__in=[p.chunk_id for p in outcome.passages]).values_list("pk", flat=True)
    )

    with transaction.atomic():
        analysis.status = AnalysisStatus.SUCCEEDED
        analysis.error_code = ""
        analysis.finished_at = timezone.now()
        analysis.suggested_category = outcome.category
        analysis.suggested_priority = outcome.priority
        analysis.summary = outcome.summary
        analysis.confidence = outcome.confidence
        analysis.no_relevant_section = outcome.no_relevant_section
        analysis.generation_model = outcome.generation_model
        analysis.embedding_model = outcome.embedding_model
        analysis.prompt_tokens = outcome.prompt_tokens
        analysis.completion_tokens = outcome.completion_tokens
        analysis.save()

        analysis.retrieved_chunks.all().delete()  # a re-run of the same row replaces its passages
        TicketAIAnalysisChunk.objects.bulk_create(
            [
                TicketAIAnalysisChunk(
                    analysis=analysis,
                    chunk_id=passage.chunk_id if passage.chunk_id in existing else None,
                    section_ref=passage.section_ref,
                    section_title=passage.section_title,
                    rank=rank,
                    similarity=passage.similarity,
                    was_cited=passage.chunk_id in outcome.cited_chunk_ids,
                )
                for rank, passage in enumerate(outcome.passages, start=1)
            ]
        )

        # update() writes only these columns: it cannot overwrite a staff edit made meanwhile, and
        # it leaves updated_at alone, which should move only when a person changes the ticket.
        ConcernTicket.objects.filter(pk=analysis.ticket_id).update(
            ai_analysis_summary=outcome.summary,
            ai_suggested_category=outcome.category,
            ai_suggested_priority=outcome.priority,
        )

    audit_logger.info(
        "ai_analysis_succeeded ticket_id=%s analysis_id=%s category=%s priority=%s cited=%d retrieved=%d",
        analysis.ticket_id,
        analysis.pk,
        outcome.category.slug if outcome.category else "-",
        outcome.priority,
        len(outcome.cited_chunk_ids),
        len(outcome.passages),
    )
    return analysis

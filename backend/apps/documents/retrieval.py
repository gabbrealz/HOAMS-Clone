"""
Find the indexed passages most relevant to a piece of text.

    retrieve(text)   embeds the text, takes the nearest passages, and drops weak ones

Two cutoffs decide which of the nearest passages are kept, and both are tuned on real tickets
(RAG_MIN_SIMILARITY, RAG_SIMILARITY_MARGIN):

* a floor, so a question the handbook does not cover returns nothing instead of its least bad match
* a margin below the best match, because similarity scores of unrelated passages cluster close to
  those of relevant ones, so the best match says more about what is "relevant" than a fixed number

Only passages embedded with the client's current embedding model are searched: vectors from two
models cannot be compared. Only documents in an indexed category are searched.

This module knows nothing about tickets. Building the query from a ticket is the caller's job.
"""

from __future__ import annotations

from dataclasses import dataclass

from django.conf import settings
from pgvector.django import CosineDistance

from apps.ai.client import AIClient, get_client

from .models import INDEXED_CATEGORIES, DocumentChunk


@dataclass(frozen=True)
class Passage:
    chunk_id: int
    document_id: int
    document_title: str
    section_ref: str
    section_title: str
    content: str
    similarity: float  # cosine similarity: 1 is identical, 0 unrelated


@dataclass(frozen=True)
class RetrievalResult:
    passages: list[Passage]  # best first
    embedding_model: str  # the model that embedded the query, for the run log


def nearest_passages(vector: list[float], *, limit: int, embedding_model: str) -> list[Passage]:
    """The `limit` passages closest to `vector`, best first, before any cutoff."""
    chunks = (
        DocumentChunk.objects.filter(
            embedding_model=embedding_model, source_document__category__in=INDEXED_CATEGORIES
        )
        .select_related("source_document")
        .annotate(distance=CosineDistance("embedding", vector))
        .order_by("distance", "id")[:limit]
    )
    return [
        Passage(
            chunk_id=chunk.pk,
            document_id=chunk.source_document_id,
            document_title=chunk.source_document.title,
            section_ref=chunk.section_ref,
            section_title=chunk.section_title,
            content=chunk.content,
            similarity=1 - chunk.distance,
        )
        for chunk in chunks
    ]


def apply_cutoffs(passages: list[Passage], *, min_similarity: float, margin: float) -> list[Passage]:
    """Keep passages at or above the floor, and within `margin` of the best one that is."""
    above = [passage for passage in passages if passage.similarity >= min_similarity]
    if not above:
        return []
    best = max(passage.similarity for passage in above)
    return [passage for passage in above if passage.similarity >= best - margin]


def retrieve(
    text: str,
    *,
    client: AIClient | None = None,
    top_k: int | None = None,
    min_similarity: float | None = None,
    margin: float | None = None,
) -> RetrievalResult:
    """The passages relevant to `text`. Empty when none clears the cutoffs, which is a valid answer."""
    text = text.strip()
    if not text:
        return RetrievalResult([], settings.GEMINI_EMBEDDING_MODEL)

    client = client or get_client()
    candidates = nearest_passages(
        client.embed_query(text), limit=top_k or settings.RAG_TOP_K, embedding_model=client.embedding_model
    )
    kept = apply_cutoffs(
        candidates,
        min_similarity=settings.RAG_MIN_SIMILARITY if min_similarity is None else min_similarity,
        margin=settings.RAG_SIMILARITY_MARGIN if margin is None else margin,
    )
    return RetrievalResult(kept, client.embedding_model)

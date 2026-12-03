"""
Index a document: embed its chunks and replace the ones stored for it.

Order matters. All embedding happens first, outside any database transaction, so a Gemini
failure halfway through leaves the existing chunks untouched. Only when every chunk has a
vector does one short transaction swap the old chunks for the new ones. Re-running it on
the same document is safe and replaces, never duplicates.
"""

from __future__ import annotations

import hashlib
import logging
import time
from dataclasses import dataclass

from django.db import transaction
from tenacity import Retrying, before_sleep_log, retry_if_exception, stop_after_attempt, stop_any

from apps.ai.client import AIClient, DocumentText, get_client
from apps.ai.exceptions import AIError

from .chunking import Chunk
from .models import Document, DocumentChunk

logger = logging.getLogger(__name__)

EMBED_BATCH_SIZE = 16  # chunks per request, so a retry repeats little work
# Rate limits (HTTP 429) are usually per minute, so retries wait up to a minute: 6 attempts
# cover about 1.5 minutes. A daily quota will not recover this way and fails with its error code.
EMBED_ATTEMPTS = 6


class TimeBudgetExceeded(Exception):
    """Embedding ran past the deadline it was given. Nothing was stored."""


@dataclass(frozen=True)
class IngestResult:
    chunks: int
    embedding_model: str


def ingest_chunks(
    document: Document,
    chunks: list[Chunk],
    *,
    client: AIClient | None = None,
    deadline: float | None = None,
) -> IngestResult:
    """`deadline` is a time.monotonic() value. Past it, embedding stops with TimeBudgetExceeded."""
    if not chunks:
        raise ValueError("Nothing to index: no chunks were produced.")
    client = client or get_client()

    vectors: list[list[float]] = []
    for start in range(0, len(chunks), EMBED_BATCH_SIZE):
        if deadline is not None and time.monotonic() > deadline:
            raise TimeBudgetExceeded
        batch = chunks[start : start + EMBED_BATCH_SIZE]
        # The section reference goes in as the passage's title: it carries context that the
        # passage text alone may not (which article, which clause).
        vectors.extend(
            _embed(client, [DocumentText(title=chunk.section_ref, text=chunk.content) for chunk in batch], deadline)
        )

    rows = [
        DocumentChunk(
            source_document=document,
            chunk_index=chunk.index,
            section_title=chunk.section_title,
            section_ref=chunk.section_ref,
            content=chunk.content,
            content_hash=_content_hash(chunk),
            embedding_model=client.embedding_model,
            embedding=vector,
        )
        for chunk, vector in zip(chunks, vectors, strict=True)
    ]

    with transaction.atomic():
        # Lock the document row so two simultaneous re-indexes of it cannot interleave.
        Document.objects.select_for_update().get(pk=document.pk)
        document.chunks.all().delete()
        DocumentChunk.objects.bulk_create(rows, batch_size=100)

    logger.info("Indexed document id=%s chunks=%s model=%s", document.pk, len(rows), client.embedding_model)
    return IngestResult(chunks=len(rows), embedding_model=client.embedding_model)


def _is_retryable(exc: BaseException) -> bool:
    return isinstance(exc, AIError) and exc.retryable


def _wait(retry_state) -> float:
    """Exponential backoff, but never sooner than the service asked for.

    A 429 says when to come back ("retry in 41s"). Retrying sooner only burns attempts.
    """
    hinted = getattr(retry_state.outcome.exception(), "retry_after", None) or 0
    backoff = min(max(4, 2 * 2 ** (retry_state.attempt_number - 1)), 60)
    return max(backoff, min(hinted + 1, 120))


def _embed(client: AIClient, items: list[DocumentText], deadline: float | None = None) -> list[list[float]]:
    def past_deadline(retry_state) -> bool:
        return deadline is not None and time.monotonic() > deadline

    # Without the deadline, 6 attempts of up to a minute each could hold one batch for minutes.
    # Past it the last error is raised, and the run records it and is retried later.
    retrying = Retrying(
        retry=retry_if_exception(_is_retryable),
        stop=stop_any(stop_after_attempt(EMBED_ATTEMPTS), past_deadline),
        wait=_wait,
        before_sleep=before_sleep_log(logger, logging.WARNING),
        reraise=True,
    )
    return retrying(client.embed_documents, items)


def _content_hash(chunk: Chunk) -> str:
    return hashlib.sha256(f"{chunk.section_ref}\n{chunk.content}".encode("utf-8")).hexdigest()

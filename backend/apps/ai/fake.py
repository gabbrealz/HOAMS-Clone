"""Offline stand-in for GeminiClient, for tests.

Embeddings are deterministic (the same text always gives the same vector) but carry no real
meaning, so two different passages are not "similar". Tests that need a particular
retrieval order should store chosen vectors in the database instead.

`generate` replays the responses you give it, in order. An Exception in the list is raised.
"""

from __future__ import annotations

import hashlib
import random
from collections.abc import Sequence

from .client import DocumentText, GenerationResult, ImageInput, l2_normalize


class FakeAIClient:
    def __init__(
        self,
        *,
        responses: Sequence[str | Exception] = (),
        dimensions: int = 768,
        embedding_model: str = "fake-embedding",
        generation_model: str = "fake-generation",
    ):
        self._responses = list(responses)
        self._dimensions = dimensions
        self.embedding_model = embedding_model
        self.generation_model = generation_model
        self.calls: list[tuple[str, dict]] = []  # what was asked, for assertions

    def _vector(self, text: str) -> list[float]:
        seed = int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:8], "big")
        rng = random.Random(seed)
        return l2_normalize([rng.uniform(-1, 1) for _ in range(self._dimensions)])

    def embed_documents(self, items: Sequence[DocumentText]) -> list[list[float]]:
        self.calls.append(("embed_documents", {"count": len(items)}))
        return [self._vector(f"{item.title}|{item.text}") for item in items]

    def embed_query(self, text: str) -> list[float]:
        self.calls.append(("embed_query", {"text": text}))
        return self._vector(text)

    def generate(
        self,
        *,
        system: str,
        prompt: str,
        images: Sequence[ImageInput] = (),
        response_schema: dict | None = None,
    ) -> GenerationResult:
        self.calls.append(
            ("generate", {"system": system, "prompt": prompt, "images": len(images), "schema": response_schema})
        )
        if not self._responses:
            raise AssertionError("FakeAIClient was asked to generate but has no responses left.")
        item = self._responses.pop(0)
        if isinstance(item, Exception):
            raise item
        return GenerationResult(text=item, model=self.generation_model, prompt_tokens=0, completion_tokens=0)

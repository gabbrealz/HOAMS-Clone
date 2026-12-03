"""
The only module that talks to Gemini.

The rest of the project depends on the small `AIClient` interface below, so the pipeline
can be tested with `apps.ai.fake.FakeAIClient` and no network.

Gemini details that shape this file (from Google's docs, checked October 2026):

* gemini-embedding-2 has no `task_type`. The task is written into the text instead:
  queries are "task: search result | query: ...", documents "title: ... | text: ...".
  gemini-embedding-001 still uses `task_type`. Both are handled, chosen by model name.
* gemini-embedding-2 returns ONE vector for a list of plain strings (it treats them as
  parts of a single document). Each text is wrapped in its own Content to get one vector
  per text, and the count is checked.
* The two embedding models' vector spaces are incompatible. Documents and queries must use
  the same model, and changing the model means re-embedding every bylaw.
* Structured output: Google's docs now show a `response_format` config key, but the SDK
  pinned in requirements.txt rejects it. The client uses `response_mime_type` plus
  `response_json_schema` (or `response_schema` on older SDKs), whichever the installed
  SDK's config class defines. `_structured_output_args` is the one place to change.
"""

from __future__ import annotations

import logging
import math
import re
import time
from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Protocol

from django.conf import settings

from .exceptions import (
    AIBlockedError,
    AIError,
    AINotConfigured,
    AIResponseError,
    AITransientError,
)

logger = logging.getLogger(__name__)

EMBED_BATCH_SIZE = 32  # texts per embedding request
# How long a generation model is skipped after it fails. A 429 with no hint is most likely a quota
# (per minute or per day) that will not clear within a run; a 5xx or timeout is usually brief.
QUOTA_COOLDOWN_SECONDS = 300
TRANSIENT_COOLDOWN_SECONDS = 30
# Google's 429 responses say when to come back: "Please retry in 41.3s" and a RetryInfo "retryDelay".
RETRY_HINT_RE = re.compile(r"retry in ([0-9.]+)s|retryDelay'?\"?:\s*'?\"?([0-9.]+)s", re.IGNORECASE)


@dataclass(frozen=True)
class ImageInput:
    data: bytes
    mime_type: str


@dataclass(frozen=True)
class DocumentText:
    """One passage to index. `title` is its section heading."""

    title: str
    text: str


@dataclass(frozen=True)
class GenerationResult:
    text: str
    model: str
    prompt_tokens: int | None = None
    completion_tokens: int | None = None


class AIClient(Protocol):
    embedding_model: str
    generation_model: str

    def embed_documents(self, items: Sequence[DocumentText]) -> list[list[float]]:
        """One unit-length vector per item, in order."""

    def embed_query(self, text: str) -> list[float]:
        """A unit-length vector for a search query."""

    def generate(
        self,
        *,
        system: str,
        prompt: str,
        images: Sequence[ImageInput] = (),
        response_schema: dict | None = None,
    ) -> GenerationResult:
        """One model call. With `response_schema` (a JSON Schema dict) the reply is JSON text."""


def l2_normalize(vector: Sequence[float]) -> list[float]:
    norm = math.sqrt(sum(x * x for x in vector))
    return list(vector) if norm == 0 else [x / norm for x in vector]


class GeminiClient:
    def __init__(
        self,
        *,
        api_key: str,
        generation_model: str,
        embedding_model: str,
        dimensions: int,
        timeout_seconds: int,
        thinking_level: str = "",
        fallback_models: Sequence[str] = (),
    ):
        # Imported here so that importing apps.ai never needs the SDK (tests use the fake).
        from google import genai
        from google.genai import types

        self._types = types
        self._dimensions = dimensions
        self.thinking_level = thinking_level.strip()
        self.timeout_seconds = timeout_seconds
        self.generation_model = generation_model
        self.fallback_models = tuple(name for name in fallback_models if name and name != generation_model)
        self._cooldowns: dict[str, float] = {}  # model -> time.monotonic() until which it is skipped
        self.embedding_model = embedding_model
        # HttpOptions.timeout is in milliseconds.
        self._client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=int(timeout_seconds * 1000)),
        )

    # ------------------------------------------------------------- embeddings

    @property
    def _uses_task_prefix(self) -> bool:
        return self.embedding_model.startswith("gemini-embedding-2")

    def embed_documents(self, items: Sequence[DocumentText]) -> list[list[float]]:
        if self._uses_task_prefix:
            texts = [f"title: {item.title.strip() or 'none'} | text: {item.text}" for item in items]
            return self._embed(texts, task_type=None)
        texts = [f"{item.title}\n\n{item.text}" for item in items]
        return self._embed(texts, task_type="RETRIEVAL_DOCUMENT")

    def embed_query(self, text: str) -> list[float]:
        if self._uses_task_prefix:
            return self._embed([f"task: search result | query: {text}"], task_type=None)[0]
        return self._embed([text], task_type="RETRIEVAL_QUERY")[0]

    def _embed(self, texts: Sequence[str], *, task_type: str | None) -> list[list[float]]:
        types = self._types
        config_args: dict = {"output_dimensionality": self._dimensions}
        if task_type:
            config_args["task_type"] = task_type
        config = types.EmbedContentConfig(**config_args)

        vectors: list[list[float]] = []
        for start in range(0, len(texts), EMBED_BATCH_SIZE):
            batch = texts[start : start + EMBED_BATCH_SIZE]
            contents = [types.Content(parts=[types.Part.from_text(text=text)]) for text in batch]
            try:
                result = self._client.models.embed_content(
                    model=self.embedding_model, contents=contents, config=config
                )
            except Exception as exc:
                raise _translate(exc) from exc

            returned = [list(embedding.values or []) for embedding in (result.embeddings or [])]
            if len(returned) != len(batch):
                raise AIResponseError(f"Asked for {len(batch)} embeddings, got {len(returned)}.")
            for vector in returned:
                if len(vector) != self._dimensions:
                    raise AIResponseError(
                        f"Expected {self._dimensions} dimensions, got {len(vector)}. "
                        "Check GEMINI_EMBEDDING_MODEL and EMBEDDING_DIMENSIONS."
                    )
                # gemini-embedding-2 already normalises; -001 does not. Normalising twice is harmless.
                vectors.append(l2_normalize(vector))
        return vectors

    # ------------------------------------------------------------- generation

    def generate(
        self,
        *,
        system: str,
        prompt: str,
        images: Sequence[ImageInput] = (),
        response_schema: dict | None = None,
    ) -> GenerationResult:
        """Tries the main model, then each fallback, moving on only for temporary errors (429, 5xx, timeout).

        Fallbacks are for generation only: embeddings from two models cannot be compared.
        """
        now = time.monotonic()
        models = [self.generation_model, *self.fallback_models]
        available = [name for name in models if self._cooldowns.get(name, 0) <= now]
        first_error: AIError | None = None

        for name in available or models:  # everything cooling down: still try, rather than fail unasked
            try:
                return self._generate_with(name, system, prompt, images, response_schema)
            except AITransientError as exc:
                self._cooldowns[name] = now + _cooldown_for(exc)
                first_error = first_error or exc
                if name != (available or models)[-1]:
                    logger.warning("Generation model %s failed (%s); trying the next one.", name, exc.code)
            except AIError as exc:
                if name == self.generation_model:
                    raise
                # A fallback that rejects the request (say, an unsupported thinking level) must not
                # hide why the main model failed.
                logger.warning("Fallback model %s rejected the request (%s); skipping it.", name, exc.code)
        raise first_error  # type: ignore[misc]  # the loop ran at least once, and only an error leaves it

    def _generate_with(
        self, model: str, system: str, prompt: str, images: Sequence[ImageInput], response_schema: dict | None
    ) -> GenerationResult:
        types = self._types
        contents: list = [types.Part.from_bytes(data=image.data, mime_type=image.mime_type) for image in images]
        contents.append(prompt)

        config: dict = {"system_instruction": system, "temperature": 0.2}
        if self.thinking_level:
            # Gemini 3.x models think by default, which adds latency a classification task
            # does not need. Empty setting = leave the model's default.
            config["thinking_config"] = {"thinking_level": self.thinking_level.upper()}
        if response_schema is not None:
            config.update(self._structured_output_args(response_schema))

        try:
            response = self._client.models.generate_content(model=model, contents=contents, config=config)
        except Exception as exc:
            raise _translate(exc) from exc
        return self._to_result(response, model)

    def _structured_output_args(self, schema: dict) -> dict:
        """Config fields that make Gemini reply with JSON matching `schema`.

        Looks at the installed SDK's config class rather than assuming a version, because
        these field names have changed between SDK releases.
        """
        fields = self._types.GenerateContentConfig.model_fields
        args: dict = {"response_mime_type": "application/json"}
        if "response_json_schema" in fields:
            args["response_json_schema"] = schema
        else:
            args["response_schema"] = schema
        return args

    def list_generation_models(self) -> list[str]:
        """Names of the models this API key can call with generateContent (used by ai_check)."""
        try:
            models = list(self._client.models.list())
        except Exception as exc:
            raise _translate(exc) from exc
        names = []
        for model in models:
            if "generateContent" in (getattr(model, "supported_actions", None) or []):
                names.append((getattr(model, "name", "") or "").removeprefix("models/"))
        return sorted(name for name in names if name)

    def _to_result(self, response, model: str) -> GenerationResult:
        feedback = getattr(response, "prompt_feedback", None)
        if feedback is not None and getattr(feedback, "block_reason", None):
            raise AIBlockedError(f"Prompt blocked: {feedback.block_reason}")

        try:
            text = response.text
        except Exception:  # the SDK can raise when there is no usable candidate
            text = None
        if not text:
            candidates = getattr(response, "candidates", None) or []
            reason = getattr(candidates[0], "finish_reason", None) if candidates else None
            if reason is not None and "SAFETY" in str(reason).upper():
                raise AIBlockedError(f"Response blocked (finish_reason={reason}).")
            raise AIResponseError(f"Empty response (finish_reason={reason}).")

        usage = getattr(response, "usage_metadata", None)
        return GenerationResult(
            text=text,
            model=model,
            prompt_tokens=getattr(usage, "prompt_token_count", None),
            completion_tokens=getattr(usage, "candidates_token_count", None),
        )


def _translate(exc: Exception) -> AIError:
    """Turn whatever the SDK raised into an AIError the rest of the code can act on."""
    status = getattr(exc, "code", None)  # google.genai.errors.APIError keeps the HTTP status here
    if isinstance(status, int):
        if status in (408, 429) or status >= 500:
            return AITransientError(
                f"Gemini API error {status}: {exc}", code=f"http_{status}", retry_after=_retry_hint(exc)
            )
        if status in (401, 403):
            return AIError(f"Gemini rejected the credentials ({status}).", code="auth_error")
        return AIError(f"Gemini API error {status}: {exc}", code=f"http_{status}")
    if isinstance(exc, (TimeoutError, ConnectionError)) or _looks_like_network_error(exc):
        return AITransientError(f"Network problem talking to Gemini: {exc}", code="network")
    return AIError(f"Unexpected error calling Gemini: {exc!r}", code="client_error")


def _cooldown_for(exc: AIError) -> float:
    if exc.code == "http_429":
        return min(exc.retry_after + 1, QUOTA_COOLDOWN_SECONDS) if exc.retry_after else QUOTA_COOLDOWN_SECONDS
    return TRANSIENT_COOLDOWN_SECONDS


def _retry_hint(exc: Exception) -> float | None:
    """Seconds the service asked us to wait, read from the error text, or None if it did not say."""
    match = RETRY_HINT_RE.search(str(exc))
    return float(match.group(1) or match.group(2)) if match else None


def _looks_like_network_error(exc: Exception) -> bool:
    name = type(exc).__name__.lower()
    return any(word in name for word in ("timeout", "connect", "network"))


# ------------------------------------------------------------------- factory

_client: AIClient | None = None


def build_client(*, generation_model: str | None = None, thinking_level: str | None = None) -> GeminiClient:
    """A GeminiClient from settings, optionally overriding the model or thinking level (for ai_check)."""
    if not settings.GEMINI_API_KEY:
        raise AINotConfigured("GEMINI_API_KEY is not set.")
    return GeminiClient(
        api_key=settings.GEMINI_API_KEY,
        generation_model=generation_model or settings.GEMINI_GENERATION_MODEL,
        embedding_model=settings.GEMINI_EMBEDDING_MODEL,
        dimensions=settings.EMBEDDING_DIMENSIONS,
        timeout_seconds=settings.AI_REQUEST_TIMEOUT_SECONDS,
        thinking_level=settings.GEMINI_THINKING_LEVEL if thinking_level is None else thinking_level,
        fallback_models=() if generation_model else settings.GEMINI_FALLBACK_MODELS,
    )


def get_client() -> AIClient:
    """The shared client, built on first use from settings."""
    global _client
    if _client is None:
        _client = build_client()
    return _client


@contextmanager
def use_client(client: AIClient) -> Iterator[AIClient]:
    """Swap in another client, e.g. the fake in tests. The previous one is restored on exit."""
    global _client
    previous, _client = _client, client
    try:
        yield client
    finally:
        _client = previous

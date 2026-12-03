"""Errors raised by the AI layer.

Callers decide what to do from two attributes only:

    code       short, stable string; safe to store in the database and to log
    retryable  True when trying the same request again later can plausibly succeed

Messages are for server logs. They are never shown to residents.
"""


class AIError(Exception):
    code = "ai_error"
    retryable = False

    def __init__(
        self,
        message: str = "",
        *,
        code: str | None = None,
        retryable: bool | None = None,
        retry_after: float | None = None,
    ):
        super().__init__(message or code or self.code)
        # Seconds the service asked us to wait before trying again (from a 429 response), if it said.
        self.retry_after = retry_after
        if code is not None:
            self.code = code
        if retryable is not None:
            self.retryable = retryable


class AINotConfigured(AIError):
    """No API key (or the feature is switched off)."""

    code = "not_configured"


class AITransientError(AIError):
    """Timeout, rate limit, server error, network trouble: worth retrying later."""

    code = "transient"
    retryable = True


class AIBlockedError(AIError):
    """Gemini declined to answer (safety filters). The same input will be declined again."""

    code = "blocked"


class AIResponseError(AIError):
    """Gemini answered, but not with something usable: empty, or the wrong number or size of vectors.

    Retryable because model output is not deterministic; the worker caps the attempts.
    """

    code = "bad_response"
    retryable = True

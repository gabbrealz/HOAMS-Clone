import time
from unittest import mock

from django.test import SimpleTestCase

from apps.ai import client as client_module
from apps.ai.client import GeminiClient, GenerationResult
from apps.ai.exceptions import AIError, AITransientError


def make_client(*fallbacks: str) -> GeminiClient:
    # Skips __init__, which needs the Google SDK and an API key.
    client = GeminiClient.__new__(GeminiClient)
    client.generation_model = "a"
    client.fallback_models = tuple(fallbacks)
    client._cooldowns = {}
    return client


def quota() -> AITransientError:
    return AITransientError("quota", code="http_429")


class FallbackTests(SimpleTestCase):
    def run_generate(self, client, behaviour):
        """`behaviour` maps a model name to an exception to raise; other models answer."""
        calls = []

        def fake(self, model, *args):
            calls.append(model)
            if model in behaviour:
                raise behaviour[model]
            return GenerationResult(text="ok", model=model)

        with mock.patch.object(GeminiClient, "_generate_with", autospec=True, side_effect=fake):
            try:
                result = client.generate(system="s", prompt="p")
            except AIError as exc:
                return calls, exc
        return calls, result

    def test_the_main_model_answers_when_it_can(self):
        calls, result = self.run_generate(make_client("b"), {})
        self.assertEqual((calls, result.model), (["a"], "a"))

    def test_a_quota_error_moves_to_the_fallback(self):
        calls, result = self.run_generate(make_client("b"), {"a": quota()})
        self.assertEqual((calls, result.model), (["a", "b"], "b"))

    def test_a_failed_model_is_skipped_while_it_cools_down(self):
        client = make_client("b")
        self.run_generate(client, {"a": quota()})
        calls, result = self.run_generate(client, {"a": quota()})
        self.assertEqual((calls, result.model), (["b"], "b"))

    def test_a_model_is_tried_again_once_its_cooldown_ends(self):
        client = make_client("b")
        self.run_generate(client, {"a": quota()})
        client._cooldowns["a"] = time.monotonic() - 1
        calls, result = self.run_generate(client, {})
        self.assertEqual((calls, result.model), (["a"], "a"))

    def test_when_every_model_is_cooling_down_it_still_tries(self):
        client = make_client("b")
        client._cooldowns = {"a": time.monotonic() + 100, "b": time.monotonic() + 100}
        calls, result = self.run_generate(client, {})
        self.assertEqual((calls, result.model), (["a"], "a"))

    def test_when_all_fail_the_main_models_error_is_raised(self):
        error = quota()
        calls, raised = self.run_generate(make_client("b"), {"a": error, "b": AITransientError("x", code="http_503")})
        self.assertEqual(calls, ["a", "b"])
        self.assertIs(raised, error)

    def test_a_fallback_that_rejects_the_request_is_skipped(self):
        bad = AIError("unsupported", code="http_400")
        calls, result = self.run_generate(make_client("b", "c"), {"a": quota(), "b": bad})
        self.assertEqual((calls, result.model), (["a", "b", "c"], "c"))

    def test_a_permanent_error_from_the_main_model_is_not_masked(self):
        bad = AIError("bad key", code="auth_error")
        calls, raised = self.run_generate(make_client("b"), {"a": bad})
        self.assertEqual(calls, ["a"])
        self.assertIs(raised, bad)

    def test_without_fallbacks_the_error_passes_through(self):
        error = quota()
        calls, raised = self.run_generate(make_client(), {"a": error})
        self.assertEqual(calls, ["a"])
        self.assertIs(raised, error)


class CooldownTests(SimpleTestCase):
    def test_follows_the_services_hint(self):
        error = AITransientError("q", code="http_429", retry_after=12)
        self.assertEqual(client_module._cooldown_for(error), 13)

    def test_caps_a_long_hint(self):
        error = AITransientError("q", code="http_429", retry_after=5000)
        self.assertEqual(client_module._cooldown_for(error), client_module.QUOTA_COOLDOWN_SECONDS)

    def test_assumes_a_quota_when_there_is_no_hint(self):
        self.assertEqual(client_module._cooldown_for(quota()), client_module.QUOTA_COOLDOWN_SECONDS)

    def test_a_server_error_cools_down_briefly(self):
        error = AITransientError("x", code="http_503")
        self.assertEqual(client_module._cooldown_for(error), client_module.TRANSIENT_COOLDOWN_SECONDS)

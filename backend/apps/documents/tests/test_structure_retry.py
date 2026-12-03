import time
from unittest import mock

from django.test import SimpleTestCase

from apps.ai.exceptions import AIError, AITransientError
from apps.ai.fake import FakeAIClient
from apps.documents import structure


def generate(client, deadline=None):
    return structure._generate(client, "system", "prompt", {}, deadline)


class GenerateRetryTests(SimpleTestCase):
    def setUp(self):
        patcher = mock.patch.object(structure.time, "sleep")
        self.sleep = patcher.start()
        self.addCleanup(patcher.stop)

    def test_a_quota_error_without_a_hint_is_not_retried(self):
        client = FakeAIClient(responses=[AITransientError("quota", code="http_429"), "never used"])
        with self.assertRaises(AITransientError):
            generate(client)
        self.assertEqual(len(client.calls), 1)
        self.sleep.assert_not_called()

    def test_a_quota_error_asking_for_a_long_wait_is_not_retried(self):
        error = AITransientError("quota", code="http_429", retry_after=90)
        client = FakeAIClient(responses=[error, "never used"])
        with self.assertRaises(AITransientError):
            generate(client)
        self.assertEqual(len(client.calls), 1)

    def test_a_short_hinted_wait_is_honoured(self):
        error = AITransientError("slow down", code="http_429", retry_after=5)
        client = FakeAIClient(responses=[error, "ok"])
        self.assertEqual(generate(client), "ok")
        self.sleep.assert_called_once_with(6)

    def test_a_timeout_is_retried(self):
        client = FakeAIClient(responses=[AITransientError("slow", code="http_504"), "ok"])
        self.assertEqual(generate(client), "ok")
        self.assertEqual(len(client.calls), 2)

    def test_gives_up_after_the_attempt_limit(self):
        errors = [AITransientError("busy", code="http_503") for _ in range(structure.ATTEMPTS)]
        client = FakeAIClient(responses=errors)
        with self.assertRaises(AITransientError):
            generate(client)
        self.assertEqual(len(client.calls), structure.ATTEMPTS)
        self.assertEqual(self.sleep.call_count, structure.ATTEMPTS - 1)

    def test_never_sleeps_past_the_deadline(self):
        client = FakeAIClient(responses=[AITransientError("busy", code="http_503"), "never used"])
        with self.assertRaises(AITransientError):
            generate(client, deadline=time.monotonic() + 1)
        self.sleep.assert_not_called()

    def test_a_permanent_error_is_not_retried(self):
        client = FakeAIClient(responses=[AIError("bad key", code="auth_error"), "never used"])
        with self.assertRaises(AIError):
            generate(client)
        self.assertEqual(len(client.calls), 1)

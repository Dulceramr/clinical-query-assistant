"""Claude provider: request settings and error handling."""
import anthropic
import httpx
import pytest

from app.ai_providers import ClaudeProvider
from app.ai_service import OUTPUT_SCHEMA, SYSTEM_PROMPT, AIServiceError
from tests.fakes import AI_ANSWER, FakeClaudeClient


def generate(client, model="claude-opus-5-5"):
    return ClaudeProvider(client, model).generate(SYSTEM_PROMPT, "prompt", OUTPUT_SCHEMA)


def test_returns_the_parsed_answer():
    assert generate(FakeClaudeClient()) == AI_ANSWER


def test_request_settings():
    client = FakeClaudeClient()
    generate(client)
    request = client.calls[0]

    assert request["model"] == "claude-opus-5-5"
    assert request["system"] == SYSTEM_PROMPT
    assert request["output_config"]["effort"] == "low"                 # short task: fewer tokens
    assert request["output_config"]["format"]["type"] == "json_schema"  # always valid JSON
    assert request["fallbacks"] == "default"                            # retry if a request is declined
    assert "server-side-fallback-2026-07-01" in request["betas"]


def test_models_without_server_fallback_do_not_send_it():
    client = FakeClaudeClient()
    generate(client, model="claude-haiku-5-5")

    assert "fallbacks" not in client.calls[0]
    assert "betas" not in client.calls[0]


def test_refusal_gives_a_clear_error():
    with pytest.raises(AIServiceError, match="declined"):
        generate(FakeClaudeClient(stop_reason="refusal"))


def test_connection_problem_gives_a_clear_error():
    error = anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com"))
    with pytest.raises(AIServiceError, match="could not be reached"):
        generate(FakeClaudeClient(error=error))

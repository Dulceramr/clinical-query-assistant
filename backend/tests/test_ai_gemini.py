"""Gemini provider: request settings and error handling."""
import httpx
import pytest
from google.genai import errors

from app.ai_providers import GeminiProvider
from app.ai_service import OUTPUT_SCHEMA, SYSTEM_PROMPT, AIServiceError
from tests.fakes import AI_ANSWER, FakeGeminiClient


def generate(client, model="gemini-4-hydrogen"):
    return GeminiProvider(client, model).generate(SYSTEM_PROMPT, "prompt", OUTPUT_SCHEMA)


def test_returns_the_parsed_answer():
    assert generate(FakeGeminiClient()) == AI_ANSWER


def test_request_settings():
    client = FakeGeminiClient()
    generate(client)
    request = client.calls[0]
    config = request["config"]

    assert request["model"] == "gemini-4-hydrogen"
    assert request["contents"] == "prompt"
    assert config["system_instruction"] == SYSTEM_PROMPT
    assert config["response_mime_type"] == "application/json"   # always valid JSON...
    assert config["response_json_schema"] == OUTPUT_SCHEMA      # ...with our exact shape


@pytest.mark.parametrize("reason", ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"])
def test_blocked_answer_gives_a_clear_error(reason):
    with pytest.raises(AIServiceError, match="declined"):
        generate(FakeGeminiClient(finish_reason=reason))


def test_blocked_prompt_gives_a_clear_error():
    with pytest.raises(AIServiceError, match="declined"):
        generate(FakeGeminiClient(block_reason="SAFETY"))


def test_answer_too_long():
    with pytest.raises(AIServiceError, match="too long"):
        generate(FakeGeminiClient(finish_reason="MAX_TOKENS"))


def test_unreadable_answer():
    with pytest.raises(AIServiceError, match="could not be read"):
        generate(FakeGeminiClient(text="this is not json"))


def test_rate_limit_gives_a_clear_error():
    # The free tier has per-minute and per-day limits.
    error = errors.ClientError(429, {"error": {"message": "Resource exhausted"}})
    with pytest.raises(AIServiceError, match="limit"):
        generate(FakeGeminiClient(error=error))


@pytest.mark.parametrize("code", [400, 401, 403])
def test_bad_key_or_model_gives_a_clear_error(code):
    error = errors.ClientError(code, {"error": {"message": "API key not valid"}})
    with pytest.raises(AIServiceError, match="API key and model"):
        generate(FakeGeminiClient(error=error))


def test_server_error():
    error = errors.ServerError(503, {"error": {"message": "Unavailable"}})
    with pytest.raises(AIServiceError, match="HTTP 503"):
        generate(FakeGeminiClient(error=error))


def test_connection_problem():
    with pytest.raises(AIServiceError, match="could not be reached"):
        generate(FakeGeminiClient(error=httpx.ConnectError("no network")))

"""AI providers. Each one turns (system prompt, user prompt, JSON schema) into a dict,
and translates its own errors into AIServiceError with a message for the user.

Choose with environment variables:
  GEMINI_API_KEY / ANTHROPIC_API_KEY   which providers are available
  AI_PROVIDER                          default provider ("gemini" or "claude")
  GEMINI_MODEL / CLAUDE_MODEL          optional model override
"""
import json
import os

from app.ai_service import AIServiceError

# The AI libraries (anthropic, google-genai) are imported inside the functions
# that use them, not here: they are big, and loading them at startup made the
# server too slow to start on free hosting. See tests/test_startup.py.

PROVIDERS = {
    # Listed in order of preference when AI_PROVIDER is not set (free tier first).
    "gemini": {"label": "Google Gemini", "key_env": "GEMINI_API_KEY",
               "model_env": "GEMINI_MODEL", "default_model": "gemini-4-hydrogen"},
    "claude": {"label": "Anthropic Claude", "key_env": "ANTHROPIC_API_KEY",
               "model_env": "CLAUDE_MODEL", "default_model": "claude-opus-5-5"},
}


def configured_provider_ids(env=os.environ) -> list[str]:
    """Providers that have an API key on this server."""
    return [pid for pid, info in PROVIDERS.items() if env.get(info["key_env"])]


def default_provider_id(configured: list[str], env=os.environ) -> str | None:
    chosen = env.get("AI_PROVIDER", "").strip().lower()
    if chosen in configured:
        return chosen
    return configured[0] if configured else None


def model_for(provider_id: str, env=os.environ) -> str:
    info = PROVIDERS[provider_id]
    return env.get(info["model_env"]) or info["default_model"]


def build_provider(provider_id: str):
    """Creates the real provider with its API key from the environment."""
    import anthropic
    from google import genai

    info = PROVIDERS[provider_id]
    key = os.environ[info["key_env"]]
    if provider_id == "gemini":
        return GeminiProvider(genai.Client(api_key=key), model_for("gemini"))
    return ClaudeProvider(anthropic.Anthropic(api_key=key), model_for("claude"))


def _parse_json(text) -> dict:
    try:
        return json.loads(text)
    except (TypeError, json.JSONDecodeError):
        raise AIServiceError("The AI returned an answer that could not be read.") from None


class ClaudeProvider:
    id = "claude"

    # Models that accept server-side fallbacks (a declined request is retried on
    # another model in the same call). Other models are called without it.
    SERVER_FALLBACK_MODELS = {
        "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5",
        "claude-fable-5-2", "claude-fable-5-1",
    }

    def __init__(self, client, model: str):
        self.client, self.model = client, model

    def generate(self, system: str, prompt: str, schema: dict) -> dict:
        import anthropic
        request = {
            "model": self.model,
            "max_tokens": 8000,
            "system": system,
            "messages": [{"role": "user", "content": prompt}],
            "output_config": {
                "effort": "low",   # short writing task: fewer tokens
                "format": {"type": "json_schema", "schema": schema},
            },
        }
        if self.model in self.SERVER_FALLBACK_MODELS:
            request["betas"] = ["server-side-fallback-2026-07-01"]
            request["fallbacks"] = "default"

        try:
            response = self.client.beta.messages.create(**request)
        except anthropic.AuthenticationError:
            raise AIServiceError("The AI service rejected the API key. Check the server configuration.") from None
        except anthropic.RateLimitError:
            raise AIServiceError("The AI service is busy or over its usage limit. Try again in a minute.") from None
        except anthropic.APIConnectionError:
            raise AIServiceError("The AI service could not be reached. Please try again.") from None
        except anthropic.APIStatusError as error:
            raise AIServiceError(f"The AI service returned an error (HTTP {error.status_code}).") from None

        if response.stop_reason == "refusal":
            raise AIServiceError("The AI declined to draft queries for this data.")
        if response.stop_reason == "max_tokens":
            raise AIServiceError("The AI answer was too long. Try with fewer patients.")

        text = next((block.text for block in response.content if block.type == "text"), None)
        return _parse_json(text)


class GeminiProvider:
    id = "gemini"

    # finish_reason values meaning the answer was blocked or cut for policy reasons.
    BLOCKED_REASONS = {"SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"}

    def __init__(self, client, model: str):
        self.client, self.model = client, model

    def generate(self, system: str, prompt: str, schema: dict) -> dict:
        import httpx
        from google.genai import errors as genai_errors
        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=prompt,
                config={
                    "system_instruction": system,
                    "response_mime_type": "application/json",
                    "response_json_schema": schema,
                    "max_output_tokens": 8000,
                },
            )
        except genai_errors.ClientError as error:
            if error.code == 429:
                raise AIServiceError(
                    "The AI service is over its usage limit (free tier limits are per minute "
                    "and per day). Try again later.") from None
            raise AIServiceError(
                f"The AI service rejected the request (HTTP {error.code}). "
                "Check the API key and model name in the server configuration.") from None
        except genai_errors.APIError as error:
            raise AIServiceError(f"The AI service returned an error (HTTP {error.code}).") from None
        except httpx.TransportError:
            raise AIServiceError("The AI service could not be reached. Please try again.") from None

        feedback = getattr(response, "prompt_feedback", None)
        if feedback is not None and getattr(feedback, "block_reason", None):
            raise AIServiceError("The AI declined to draft queries for this data.")
        if not response.candidates:
            raise AIServiceError("The AI returned an empty answer. Please try again.")

        reason = _name(response.candidates[0].finish_reason)
        if reason in self.BLOCKED_REASONS:
            raise AIServiceError("The AI declined to draft queries for this data.")
        if reason == "MAX_TOKENS":
            raise AIServiceError("The AI answer was too long. Try with fewer patients.")

        return _parse_json(response.text)


def _name(value) -> str:
    """finish_reason is an enum in the SDK; tests may pass a plain string."""
    return getattr(value, "name", None) or str(value)

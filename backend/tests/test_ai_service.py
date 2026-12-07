"""AI query drafting. The real Claude API is never called in tests: a fake client
records what we send and returns a fixed answer (same idea as jest.fn())."""
import json
from types import SimpleNamespace

import anthropic
import httpx
import pytest
from fastapi.testclient import TestClient

from app.ai_service import MAX_PATIENTS_FOR_AI, AIServiceError, build_prompt, draft_queries
from app.main import app, get_ai_client, get_today
from tests.factories import TODAY

AI_ANSWER = {
    "summary": "1 of 2 patients has issues. Temperature is missing for P007.",
    "queries": [{"row": 7, "patient_id": "P007",
                 "query": "Please provide the temperature recorded at Visit 1 for patient P007."}],
}


class FakeClient:
    """Mimics anthropic.Anthropic().beta.messages.create."""

    def __init__(self, answer=AI_ANSWER, stop_reason="end_turn", error=None):
        self.calls = []
        self._answer, self._stop_reason, self._error = answer, stop_reason, error
        self.beta = SimpleNamespace(messages=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        if self._error:
            raise self._error
        return SimpleNamespace(
            stop_reason=self._stop_reason,
            content=[SimpleNamespace(type="text", text=json.dumps(self._answer))],
        )


def patient(row, pid, issues):
    # Same shape as a patient in the /api/validate response (what React sends back).
    return {"row": row, "patient_id": pid, "status": "critical" if issues else "clean",
            "has_missing_data": bool(issues), "has_errors": False, "needs_review": False,
            "issues": [{"rule": r, "severity": "critical", "category": "missing_data", "message": m}
                       for r, m in issues]}


CLEAN = patient(1, "P001", [])
P007 = patient(7, "P007", [("MISSING_TEMPERATURE", "Patient P007: Temperature is missing.")])


# --- The prompt ---

def test_prompt_includes_issues_and_skips_clean_patients():
    prompt = build_prompt([CLEAN, P007])

    assert "P007" in prompt
    assert "Temperature is missing" in prompt
    assert "P001" not in prompt


def test_prompt_is_capped_to_control_cost():
    many = [patient(i, f"X{i:03}", [("R", f"issue {i}")]) for i in range(1, 51)]
    prompt = build_prompt(many)

    assert f"X{MAX_PATIENTS_FOR_AI:03}" in prompt
    assert f"X{MAX_PATIENTS_FOR_AI + 1:03}" not in prompt
    assert f"{50 - MAX_PATIENTS_FOR_AI} more patients" in prompt


# --- Calling the model ---

def test_no_issues_means_no_api_call():
    client = FakeClient()
    result = draft_queries(client, [CLEAN], model="claude-opus-5-5")

    assert client.calls == []          # nothing sent, nothing paid
    assert result["queries"] == []
    assert "no issues" in result["summary"].lower()


def test_returns_the_drafted_queries():
    result = draft_queries(FakeClient(), [CLEAN, P007], model="claude-opus-5-5")

    assert result["summary"] == AI_ANSWER["summary"]
    assert result["queries"] == AI_ANSWER["queries"]
    assert result["model"] == "claude-opus-5-5"


def test_request_settings():
    client = FakeClient()
    draft_queries(client, [P007], model="claude-opus-5-5")
    request = client.calls[0]

    assert request["model"] == "claude-opus-5-5"
    assert request["output_config"]["effort"] == "low"                 # short task: fewer tokens
    assert request["output_config"]["format"]["type"] == "json_schema"  # always valid JSON
    assert request["fallbacks"] == "default"                            # retry if a request is declined
    assert "server-side-fallback-2026-07-01" in request["betas"]


def test_models_without_server_fallback_do_not_send_it():
    client = FakeClient()
    draft_queries(client, [P007], model="claude-haiku-5-5")

    assert "fallbacks" not in client.calls[0]
    assert "betas" not in client.calls[0]


def test_refusal_gives_a_clear_error():
    with pytest.raises(AIServiceError, match="declined"):
        draft_queries(FakeClient(stop_reason="refusal"), [P007], model="claude-opus-5-5")


def test_connection_problem_gives_a_clear_error():
    error = anthropic.APIConnectionError(request=httpx.Request("POST", "https://api.anthropic.com"))
    with pytest.raises(AIServiceError, match="could not be reached"):
        draft_queries(FakeClient(error=error), [P007], model="claude-opus-5-5")


# --- The endpoint ---

@pytest.fixture
def api():
    app.dependency_overrides[get_today] = lambda: TODAY
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_endpoint_without_api_key_explains_ai_is_off(api, monkeypatch):
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)

    response = api.post("/api/draft-queries", json={"patients": [P007]})

    assert response.status_code == 503
    assert "not configured" in response.json()["detail"]


def test_endpoint_returns_queries(api):
    app.dependency_overrides[get_ai_client] = lambda: FakeClient()

    response = api.post("/api/draft-queries", json={"patients": [CLEAN, P007]})

    assert response.status_code == 200
    assert response.json()["queries"][0]["patient_id"] == "P007"


def test_endpoint_turns_ai_errors_into_502(api):
    app.dependency_overrides[get_ai_client] = lambda: FakeClient(stop_reason="refusal")

    response = api.post("/api/draft-queries", json={"patients": [P007]})

    assert response.status_code == 502
    assert "declined" in response.json()["detail"]

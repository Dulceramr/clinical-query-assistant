"""Fake AI clients for tests. They record what we send and return a fixed answer,
so the real APIs are never called (no cost, same result every time)."""
import json
from types import SimpleNamespace

AI_ANSWER = {
    "summary": "1 of 2 patients has issues. Temperature is missing for P007.",
    "queries": [{"row": 7, "patient_id": "P007",
                 "query": "Please provide the temperature recorded at Visit 1 for patient P007."}],
}


def patient(row, pid, issues):
    # Same shape as a patient in the /api/validate response (what React sends back).
    return {"row": row, "patient_id": pid, "status": "critical" if issues else "clean",
            "has_missing_data": bool(issues), "has_errors": False, "needs_review": False,
            "issues": [{"rule": r, "severity": "critical", "category": "missing_data", "message": m}
                       for r, m in issues]}


CLEAN = patient(1, "P001", [])
P007 = patient(7, "P007", [("MISSING_TEMPERATURE", "Patient P007: Temperature is missing.")])


class FakeClaudeClient:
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


class FakeGeminiClient:
    """Mimics google.genai.Client().models.generate_content."""

    def __init__(self, answer=AI_ANSWER, finish_reason="STOP", block_reason=None, error=None, text=None):
        self.calls = []
        self._answer, self._finish, self._block, self._error = answer, finish_reason, block_reason, error
        self._text = text
        self.models = SimpleNamespace(generate_content=self._generate)

    def _generate(self, **kwargs):
        self.calls.append(kwargs)
        if self._error:
            raise self._error
        feedback = SimpleNamespace(block_reason=self._block) if self._block else None
        candidates = [] if self._block else [SimpleNamespace(finish_reason=self._finish)]
        text = self._text if self._text is not None else json.dumps(self._answer)
        return SimpleNamespace(prompt_feedback=feedback, candidates=candidates,
                               text=None if self._block else text)


class FakeProvider:
    """A ready-made provider, for endpoint tests."""

    def __init__(self, provider_id="gemini", model="fake-model", answer=AI_ANSWER, error=None):
        self.id, self.model = provider_id, model
        self._answer, self._error = answer, error
        self.calls = []

    def generate(self, system, prompt, schema):
        self.calls.append(prompt)
        if self._error:
            raise self._error
        return self._answer

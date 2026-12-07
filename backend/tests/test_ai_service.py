"""The shared AI logic: what we send and what we return, whatever the provider."""
from app.ai_service import MAX_PATIENTS_FOR_AI, build_prompt, draft_queries
from tests.fakes import AI_ANSWER, CLEAN, P007, FakeProvider, patient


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


def test_no_issues_means_no_api_call():
    provider = FakeProvider()
    result = draft_queries(provider, [CLEAN])

    assert provider.calls == []          # nothing sent, nothing paid
    assert result["queries"] == []
    assert "no issues" in result["summary"].lower()


def test_returns_drafts_with_provider_and_model():
    result = draft_queries(FakeProvider("gemini", "gemini-test"), [CLEAN, P007])

    assert result == {**AI_ANSWER, "provider": "gemini", "model": "gemini-test"}

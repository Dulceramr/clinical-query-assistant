"""AI endpoints: which providers exist, and drafting queries with one of them."""
import pytest
from fastapi.testclient import TestClient

from app.ai_providers import default_provider_id
from app.ai_service import AIServiceError
from app.main import app, get_configured_providers, get_provider_factory
from tests.fakes import CLEAN, P007, FakeProvider


@pytest.fixture
def api():
    yield TestClient(app)
    app.dependency_overrides.clear()


def configure(provider_ids, error=None):
    """Pretend these providers have API keys, and record which one gets used."""
    used = []

    def factory(provider_id):
        used.append(provider_id)
        return FakeProvider(provider_id, f"{provider_id}-model", error=error)

    app.dependency_overrides[get_configured_providers] = lambda: provider_ids
    app.dependency_overrides[get_provider_factory] = lambda: factory
    return used


# --- Choosing the default provider ---

def test_default_is_the_first_configured_provider():
    assert default_provider_id(["gemini", "claude"], env={}) == "gemini"
    assert default_provider_id(["claude"], env={}) == "claude"


def test_ai_provider_variable_picks_the_default():
    assert default_provider_id(["gemini", "claude"], env={"AI_PROVIDER": "claude"}) == "claude"


def test_ai_provider_variable_is_ignored_if_that_provider_has_no_key():
    assert default_provider_id(["gemini"], env={"AI_PROVIDER": "claude"}) == "gemini"


def test_no_provider_configured():
    assert default_provider_id([], env={}) is None


# --- GET /api/ai/providers (for a future dropdown) ---

def test_lists_only_configured_providers(api):
    configure(["gemini"])
    body = api.get("/api/ai/providers").json()

    assert body["default"] == "gemini"
    assert [p["id"] for p in body["providers"]] == ["gemini"]
    assert body["providers"][0]["label"] == "Google Gemini"


def test_lists_nothing_without_keys(api):
    configure([])
    assert api.get("/api/ai/providers").json() == {"default": None, "providers": []}


# --- POST /api/draft-queries ---

def test_uses_the_default_provider(api):
    used = configure(["gemini", "claude"])
    response = api.post("/api/draft-queries", json={"patients": [CLEAN, P007]})

    assert response.status_code == 200
    assert used == ["gemini"]
    assert response.json()["provider"] == "gemini"
    assert response.json()["model"] == "gemini-model"
    assert response.json()["queries"][0]["patient_id"] == "P007"


def test_a_configured_provider_can_be_chosen(api):
    used = configure(["gemini", "claude"])
    api.post("/api/draft-queries", json={"patients": [P007], "provider": "claude"})

    assert used == ["claude"]


def test_a_provider_without_key_cannot_be_chosen(api):
    configure(["gemini"])
    response = api.post("/api/draft-queries", json={"patients": [P007], "provider": "claude"})

    assert response.status_code == 400
    assert "not available" in response.json()["detail"]


def test_unknown_provider_cannot_be_chosen(api):
    configure(["gemini"])
    response = api.post("/api/draft-queries", json={"patients": [P007], "provider": "expensive-model"})
    assert response.status_code == 400


def test_without_any_key_ai_is_off(api):
    configure([])
    response = api.post("/api/draft-queries", json={"patients": [P007]})

    assert response.status_code == 503
    assert "not configured" in response.json()["detail"]


def test_ai_errors_become_502(api):
    configure(["gemini"], error=AIServiceError("The AI declined to draft queries for this data."))
    response = api.post("/api/draft-queries", json={"patients": [P007]})

    assert response.status_code == 502
    assert "declined" in response.json()["detail"]

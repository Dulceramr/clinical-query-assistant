"""API tests. TestClient sends real HTTP requests to the app, without starting a server."""
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import MAX_UPLOAD_BYTES, app, get_today
from tests.factories import TODAY

MOCK_CSV = Path(__file__).parent.parent / "data" / "mock_data.csv"
HEADER = "Patient_ID,Birth_Date,Visit_1_Date,Visit_2_Date,Systolic_BP,Diastolic_BP,Heart_Rate,Temperature"


@pytest.fixture
def client():
    # Same idea as before: the test decides what "today" is.
    app.dependency_overrides[get_today] = lambda: TODAY
    yield TestClient(app)
    app.dependency_overrides.clear()


def upload(client, content: bytes, filename="patients.csv"):
    return client.post("/api/validate", files={"file": (filename, content, "text/csv")})


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_validate_mock_file(client):
    response = upload(client, MOCK_CSV.read_bytes())

    assert response.status_code == 200
    body = response.json()
    assert body["summary"] == {
        "total": 11, "clean": 2, "warning": 1, "critical": 8,
        "missing_data": 1, "errors": 7, "needs_review": 4,
    }
    first = body["patients"][0]
    assert first == {
        "row": 1, "patient_id": "P001", "status": "clean",
        "has_missing_data": False, "has_errors": False, "needs_review": False,
        "issues": [],
    }


def test_issue_fields_in_response(client):
    patients = upload(client, MOCK_CSV.read_bytes()).json()["patients"]
    p007 = next(p for p in patients if p["patient_id"] == "P007")

    assert p007["issues"][0] == {
        "rule": "MISSING_TEMPERATURE",
        "severity": "critical",
        "category": "missing_data",
        "message": "Patient P007: Temperature is missing. Action: query the site.",
        "field": "temperature",
        "label": "Temperature",
        "value": None,
    }


def test_uses_injected_today(client):
    # Born 2026-06-01: in the future only if "today" is our fixed 2026-01-15.
    csv = f"{HEADER}\nX1,2026-06-01,2025-11-03,2025-12-01,120,80,72,36.6".encode()
    rules = [i["rule"] for i in upload(client, csv).json()["patients"][0]["issues"]]
    assert rules == ["BIRTH_DATE_IN_FUTURE"]


def test_demo_endpoint_matches_uploading_the_mock_file(client):
    assert client.get("/api/demo").json() == upload(client, MOCK_CSV.read_bytes()).json()


# --- Trying to break it: every case gets a clear message, never a crash ---

def test_empty_file(client):
    response = upload(client, b"")
    assert response.status_code == 422
    assert response.json() == {"detail": "The file is empty."}


def test_missing_columns(client):
    response = upload(client, b"Patient_ID,Birth_Date\n001,1980-05-20")
    assert response.status_code == 422
    assert "heart_rate" in response.json()["detail"]


def test_file_that_is_not_csv(client):
    response = upload(client, b"%PDF-1.7 ...", filename="report.pdf")
    assert response.status_code == 415
    assert "csv" in response.json()["detail"].lower()


def test_file_too_large(client):
    response = upload(client, b"a" * (MAX_UPLOAD_BYTES + 1))
    assert response.status_code == 413
    assert "MB" in response.json()["detail"]


def test_request_without_file(client):
    assert client.post("/api/validate").status_code == 422


# --- CORS: which websites may call this API from a browser ---

def preflight(client, origin):
    return client.options("/api/validate", headers={
        "Origin": origin, "Access-Control-Request-Method": "POST",
    })


def test_react_dev_server_is_allowed(client):
    response = preflight(client, "http://localhost:5173")
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_unknown_website_is_not_allowed(client):
    response = preflight(client, "https://evil.example.com")
    assert "access-control-allow-origin" not in response.headers

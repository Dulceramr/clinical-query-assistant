"""Custom vital sign ranges through the API."""
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app, get_today
from tests.factories import TODAY

MOCK_CSV = (Path(__file__).parent.parent / "data" / "mock_data.csv").read_bytes()

# Only the upper normal limit is raised: 110 bpm becomes normal.
# (Raising normal_min too would flag adults with 66-68 bpm, which is not what we test.)
HIGHER_HR_LIMIT = {"heart_rate": {"critical_min": 40, "normal_min": 60,
                               "normal_max": 130, "critical_max": 150}}


@pytest.fixture
def client():
    app.dependency_overrides[get_today] = lambda: TODAY
    yield TestClient(app)
    app.dependency_overrides.clear()


def upload(client, ranges=None, raw_ranges=None):
    data = {}
    if ranges is not None:
        data["vital_ranges"] = json.dumps(ranges)
    if raw_ranges is not None:
        data["vital_ranges"] = raw_ranges
    return client.post("/api/validate", files={"file": ("p.csv", MOCK_CSV, "text/csv")}, data=data)


def p007_rules(body):
    p007 = next(p for p in body["patients"] if p["patient_id"] == "P007")
    return [i["rule"] for i in p007["issues"]]


def test_default_ranges_endpoint(client):
    ranges = {r["field"]: r for r in client.get("/api/vital-ranges").json()}

    assert list(ranges) == ["systolic_bp", "diastolic_bp", "heart_rate", "temperature"]
    assert ranges["heart_rate"] == {
        "field": "heart_rate", "label": "Heart rate", "unit": "bpm",
        "critical_min": 40, "normal_min": 60, "normal_max": 100, "critical_max": 150,
    }


def test_without_custom_ranges_defaults_are_used(client):
    body = upload(client).json()

    assert body["custom_ranges"] is False
    assert "HEART_RATE_OUT_OF_RANGE" in p007_rules(body)


def test_custom_ranges_change_the_results(client):
    body = upload(client, HIGHER_HR_LIMIT).json()

    assert body["custom_ranges"] is True
    assert p007_rules(body) == ["MISSING_TEMPERATURE"]   # 110 bpm is now normal
    assert body["summary"]["needs_review"] == 3          # was 4 with default ranges


def test_response_shows_the_ranges_that_were_used(client):
    used = {r["field"]: r for r in upload(client, HIGHER_HR_LIMIT).json()["vital_ranges"]}

    assert used["heart_rate"]["normal_max"] == 130
    assert used["systolic_bp"]["normal_max"] == 139      # not overridden: default kept


def test_demo_accepts_custom_ranges(client):
    body = client.post("/api/demo", json={"vital_ranges": HIGHER_HR_LIMIT}).json()
    assert p007_rules(body) == ["MISSING_TEMPERATURE"]


def test_ranges_out_of_order_are_rejected(client):
    bad = {"heart_rate": {"critical_min": 40, "normal_min": 100, "normal_max": 60, "critical_max": 150}}
    response = upload(client, bad)

    assert response.status_code == 422
    assert response.json()["detail"].startswith("Heart rate:")


def test_unknown_vital_sign_is_rejected(client):
    bad = {"blood_sugar": {"critical_min": 1, "normal_min": 2, "normal_max": 3, "critical_max": 4}}
    response = upload(client, bad)

    assert response.status_code == 422
    assert "blood_sugar" in response.json()["detail"]


@pytest.mark.parametrize("raw", ["not json", "[1, 2]", '{"heart_rate": {"normal_min": "abc"}}'])
def test_malformed_ranges_are_rejected(client, raw):
    response = upload(client, raw_ranges=raw)

    assert response.status_code == 422
    assert "vital_ranges" in response.json()["detail"]

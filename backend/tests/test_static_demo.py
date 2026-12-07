"""The online demo (GitHub Pages) shows saved results instead of calling the API.

This test fails if the saved file and the real API stop matching, for example
after a validation rule changes. To fix it, save the API output again:
see the README, "Online demo".
"""
import json
from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app, get_today
from tests.factories import TODAY

STATIC_DEMO = Path(__file__).parents[2] / "frontend" / "src" / "demo" / "demoResponse.json"


def test_saved_demo_results_match_the_api():
    app.dependency_overrides[get_today] = lambda: TODAY
    try:
        live = TestClient(app).get("/api/demo").json()
    finally:
        app.dependency_overrides.clear()

    assert json.loads(STATIC_DEMO.read_text(encoding="utf-8")) == live

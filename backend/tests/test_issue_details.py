"""Each issue says which field it is about, a readable label and the value to show.

The dashboard uses these to show issues point by point (label, value, tag),
instead of making the reader find the value inside a sentence.
"""
import pytest

from app.dataset import validate_dataset
from app.validator import validate_patient
from tests.factories import TODAY, make_patient


def only_issue(patient):
    issues = validate_patient(patient, today=TODAY)
    assert len(issues) == 1, issues
    return issues[0]


@pytest.mark.parametrize("overrides, rule, field, label, value", [
    ({"temperature": ""}, "MISSING_TEMPERATURE", "temperature", "Temperature", None),
    ({"heart_rate": "abc"}, "INVALID_FORMAT_HEART_RATE", "heart_rate", "Heart rate", "abc"),
    ({"birth_date": "20/05/1980"}, "INVALID_FORMAT_BIRTH_DATE", "birth_date", "Birth date", "20/05/1980"),
    ({"birth_date": "2030-02-01"}, "BIRTH_DATE_IN_FUTURE", "birth_date", "Birth date", "2030-02-01"),
    ({"heart_rate": 180}, "HEART_RATE_OUT_OF_RANGE", "heart_rate", "Heart rate", "180 bpm"),
    ({"temperature": 38.4}, "TEMPERATURE_OUT_OF_RANGE", "temperature", "Temperature", "38.4 °C"),
    ({"visit_2_date": "2025-10-01"}, "VISIT_DATES_OUT_OF_ORDER", "visit_2_date", "Visit dates",
     "2025-11-03 → 2025-10-01"),
])
def test_issue_has_field_label_and_value(overrides, rule, field, label, value):
    issue = only_issue(make_patient(**overrides))
    assert (issue.rule, issue.field, issue.label, issue.value) == (rule, field, label, value)


def test_blood_pressure_shows_both_values():
    issues = validate_patient(make_patient(systolic_bp=95, diastolic_bp=95), today=TODAY)
    issue = next(i for i in issues if i.rule == "DIASTOLIC_NOT_BELOW_SYSTOLIC")
    assert (issue.field, issue.label, issue.value) == ("diastolic_bp", "Blood pressure", "95 / 95 mmHg")


def test_duplicate_id_shows_the_id():
    results = validate_dataset([make_patient(patient_id="P002"), make_patient(patient_id="P002")], today=TODAY)
    issue = results[0].issues[0]
    assert (issue.field, issue.label, issue.value) == ("patient_id", "Patient ID", "P002")


def test_the_api_returns_the_new_fields():
    from fastapi.testclient import TestClient
    from app.main import app, get_today

    app.dependency_overrides[get_today] = lambda: TODAY
    try:
        body = TestClient(app).get("/api/demo").json()
    finally:
        app.dependency_overrides.clear()

    issue = next(i for p in body["patients"] for i in p["issues"] if i["rule"] == "MISSING_TEMPERATURE")
    assert issue["field"] == "temperature" and issue["label"] == "Temperature" and issue["value"] is None


def test_issues_sent_back_without_the_new_fields_are_still_accepted():
    """Older clients send issues with only rule, severity, category and message."""
    from app.schemas import IssueOut
    issue = IssueOut(rule="X", severity="critical", category="invalid_data", message="m")
    assert issue.field is None and issue.label is None and issue.value is None

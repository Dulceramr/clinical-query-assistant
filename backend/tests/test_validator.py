"""Tests for the clinical validation rules.

We use TDD: each rule gets a failing test first, then the code to make it pass.
`today` is passed in explicitly so the tests give the same result on any day.
"""
from datetime import date

from app.validator import validate_patient

TODAY = date(2026, 1, 15)


def make_patient(**overrides):
    """A clean, valid patient. Tests override only the field they care about."""
    patient = {
        "patient_id": "001",
        "birth_date": "1980-05-20",
    }
    patient.update(overrides)
    return patient


def test_clean_patient_has_no_issues():
    assert validate_patient(make_patient(), today=TODAY) == []


def test_birth_date_in_future_is_critical():
    issues = validate_patient(make_patient(birth_date="2099-01-01"), today=TODAY)

    assert len(issues) == 1
    assert issues[0].rule == "BIRTH_DATE_IN_FUTURE"
    assert issues[0].severity == "critical"

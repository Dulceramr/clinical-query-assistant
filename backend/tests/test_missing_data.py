"""Missing data rules: the validator must report missing fields, never crash."""
import pytest

from app.validator import summarize, validate_patient
from tests.factories import TODAY, make_patient

REQUIRED_FIELDS = [
    "patient_id", "birth_date", "visit_1_date",
    "systolic_bp", "diastolic_bp", "heart_rate", "temperature",
]


def without(field):
    """A clean patient with one field completely removed."""
    patient = make_patient()
    del patient[field]
    return patient


@pytest.mark.parametrize("field", REQUIRED_FIELDS)
def test_missing_required_field_is_reported(field):
    issues = validate_patient(without(field), today=TODAY)

    assert len(issues) == 1
    assert issues[0].rule == f"MISSING_{field.upper()}"
    assert issues[0].category == "missing_data"
    assert issues[0].severity == "critical"


# Real data shows "missing" in many ways. pandas turns empty CSV cells into NaN.
@pytest.mark.parametrize("empty_value", [None, "", "   ", float("nan")])
def test_empty_values_count_as_missing(empty_value):
    issues = validate_patient(make_patient(temperature=empty_value), today=TODAY)

    assert [i.rule for i in issues] == ["MISSING_TEMPERATURE"]


def test_missing_message_is_readable():
    issues = validate_patient(make_patient(temperature=None), today=TODAY)
    assert "Temperature is missing" in issues[0].message


def test_visit_2_is_optional():
    # Visit 2 may simply not have happened yet.
    assert validate_patient(make_patient(visit_2_date=None), today=TODAY) == []


def test_missing_systolic_does_not_break_cross_field_check():
    issues = validate_patient(make_patient(systolic_bp=None), today=TODAY)
    assert [i.rule for i in issues] == ["MISSING_SYSTOLIC_BP"]


def test_out_of_range_values_are_invalid_data():
    issues = validate_patient(make_patient(systolic_bp=210), today=TODAY)
    assert issues[0].category == "invalid_data"


# --- Patient summary: feeds the traffic light and the UI filter buttons ---

def test_summary_of_clean_patient():
    summary = summarize([])

    assert summary.status == "clean"
    assert not summary.has_missing_data
    assert not summary.has_errors
    assert not summary.needs_review


def test_summary_patient_can_be_in_several_filters():
    # Missing temperature AND a slightly high heart rate.
    issues = validate_patient(make_patient(temperature=None, heart_rate=110), today=TODAY)
    summary = summarize(issues)

    assert summary.status == "critical"   # worst severity wins
    assert summary.has_missing_data
    assert summary.needs_review
    assert not summary.has_errors         # no critical *invalid* value


def test_summary_warning_only():
    issues = validate_patient(make_patient(heart_rate=110), today=TODAY)
    summary = summarize(issues)

    assert summary.status == "warning"
    assert summary.needs_review
    assert not summary.has_missing_data

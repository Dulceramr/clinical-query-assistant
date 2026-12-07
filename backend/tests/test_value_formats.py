"""Values from a CSV arrive as text: the validator must parse them safely."""
import pytest

from app.validator import validate_patient
from tests.factories import TODAY, make_patient


def test_numbers_written_as_text_are_accepted():
    patient = make_patient(systolic_bp="120", heart_rate=" 72 ", temperature="36.6")
    assert validate_patient(patient, today=TODAY) == []


@pytest.mark.parametrize("bad_value", ["seventy", "72 bpm", "nan", "inf", "1,000"])
def test_vital_that_is_not_a_number_is_reported(bad_value):
    issues = validate_patient(make_patient(heart_rate=bad_value), today=TODAY)

    assert [i.rule for i in issues] == ["INVALID_FORMAT_HEART_RATE"]
    assert issues[0].severity == "critical"
    assert issues[0].category == "invalid_data"
    assert "is not a number" in issues[0].message


# Only ISO dates (YYYY-MM-DD) are accepted. "03/04/2025" could be March 4 or
# April 3, so guessing would risk silently wrong data.
@pytest.mark.parametrize("bad_date", ["15/03/1988", "03/04/2025", "March 3, 1988", "1988-13-45"])
def test_date_not_in_iso_format_is_reported(bad_date):
    issues = validate_patient(make_patient(birth_date=bad_date), today=TODAY)

    assert [i.rule for i in issues] == ["INVALID_FORMAT_BIRTH_DATE"]
    assert "YYYY-MM-DD" in issues[0].message


def test_bad_visit_date_does_not_break_visit_order_check():
    issues = validate_patient(make_patient(visit_1_date="yesterday"), today=TODAY)
    assert [i.rule for i in issues] == ["INVALID_FORMAT_VISIT_1_DATE"]


def test_messages_show_numbers_without_extra_decimals():
    issues = validate_patient(make_patient(systolic_bp="210"), today=TODAY)
    assert "210 mmHg" in issues[0].message

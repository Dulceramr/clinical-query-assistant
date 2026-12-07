"""Vital sign range rules. Ranges are documented in docs/validation-rules.md."""
import pytest

from app.rules_config import DEFAULT_VITAL_RANGES, VitalRange
from app.validator import validate_patient
from tests.factories import TODAY, make_patient


def severity_for(field, value, vital_ranges=DEFAULT_VITAL_RANGES):
    """Validate a clean patient with one vital changed; return that vital's severity."""
    issues = validate_patient(make_patient(**{field: value}), today=TODAY,
                              vital_ranges=vital_ranges)
    matching = [i for i in issues if i.rule == f"{field.upper()}_OUT_OF_RANGE"]
    return matching[0].severity if matching else "normal"


# Boundary values: the edges of every range, where bugs usually hide.
@pytest.mark.parametrize("field, value, expected", [
    ("systolic_bp", 69, "critical"),
    ("systolic_bp", 70, "warning"),
    ("systolic_bp", 89, "warning"),
    ("systolic_bp", 90, "normal"),
    ("systolic_bp", 139, "normal"),
    ("systolic_bp", 140, "warning"),
    ("systolic_bp", 200, "warning"),
    ("systolic_bp", 201, "critical"),

    ("diastolic_bp", 39, "critical"),
    ("diastolic_bp", 40, "warning"),
    ("diastolic_bp", 59, "warning"),
    ("diastolic_bp", 60, "normal"),
    ("diastolic_bp", 89, "normal"),
    ("diastolic_bp", 90, "warning"),
    ("diastolic_bp", 119, "warning"),  # stays below systolic 120 on purpose
    ("diastolic_bp", 121, "critical"),

    ("heart_rate", 39, "critical"),
    ("heart_rate", 40, "warning"),
    ("heart_rate", 59, "warning"),
    ("heart_rate", 60, "normal"),
    ("heart_rate", 100, "normal"),
    ("heart_rate", 101, "warning"),
    ("heart_rate", 150, "warning"),
    ("heart_rate", 151, "critical"),

    ("temperature", 34.9, "critical"),
    ("temperature", 35.0, "warning"),
    ("temperature", 35.9, "warning"),
    ("temperature", 36.0, "normal"),
    ("temperature", 37.9, "normal"),
    ("temperature", 38.0, "warning"),
    ("temperature", 40.0, "warning"),
    ("temperature", 40.1, "critical"),
])
def test_vital_sign_boundaries(field, value, expected):
    assert severity_for(field, value) == expected


def test_diastolic_equal_or_above_systolic_is_critical():
    # Typical data entry error: 80/120 typed instead of 120/80.
    issues = validate_patient(make_patient(systolic_bp=80, diastolic_bp=120), today=TODAY)

    swapped = [i for i in issues if i.rule == "DIASTOLIC_NOT_BELOW_SYSTOLIC"]
    assert len(swapped) == 1
    assert swapped[0].severity == "critical"


def test_custom_ranges_replace_the_defaults():
    # Example: a pediatric study where a heart rate of 120 bpm is normal.
    pediatric = {**DEFAULT_VITAL_RANGES,
                 "heart_rate": VitalRange(critical_min=50, normal_min=70,
                                          normal_max=130, critical_max=200)}

    assert severity_for("heart_rate", 120) == "warning"
    assert severity_for("heart_rate", 120, vital_ranges=pediatric) == "normal"


def test_invalid_custom_range_is_rejected():
    # normal_min above normal_max makes no sense: fail loudly instead of guessing.
    with pytest.raises(ValueError):
        VitalRange(critical_min=40, normal_min=100, normal_max=60, critical_max=150)

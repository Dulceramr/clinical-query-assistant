"""Configurable ranges for vital sign validation.

These are default values for a portfolio demo, NOT medical criteria.
In a real trial, ranges come from the study protocol / Data Validation Plan.
To customize them, pass a different dict to `validate_patient(vital_ranges=...)`.
See docs/validation-rules.md.
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class VitalRange:
    """How a value is classified:
    - critical: value < critical_min or value > critical_max
    - warning:  value < normal_min   or value > normal_max
    - normal:   anything else (normal_min..normal_max, inclusive)
    """
    critical_min: float
    normal_min: float
    normal_max: float
    critical_max: float

    def __post_init__(self):
        if not (self.critical_min <= self.normal_min <= self.normal_max <= self.critical_max):
            raise ValueError(
                "Invalid range: expected critical_min <= normal_min <= normal_max "
                f"<= critical_max, got {self}"
            )

    def classify(self, value: float) -> str:
        if value < self.critical_min or value > self.critical_max:
            return "critical"
        if value < self.normal_min or value > self.normal_max:
            return "warning"
        return "normal"


DEFAULT_VITAL_RANGES: dict[str, VitalRange] = {
    "systolic_bp":  VitalRange(critical_min=70, normal_min=90, normal_max=139, critical_max=200),
    "diastolic_bp": VitalRange(critical_min=40, normal_min=60, normal_max=89, critical_max=120),
    "heart_rate":   VitalRange(critical_min=40, normal_min=60, normal_max=100, critical_max=150),
    "temperature":  VitalRange(critical_min=35.0, normal_min=36.0, normal_max=37.9, critical_max=40.0),
}

FIELD_LABELS = {
    "patient_id": "Patient ID",
    "birth_date": "Birth date",
    "visit_1_date": "Visit 1 date",
    "visit_2_date": "Visit 2 date",
    "systolic_bp": "Systolic BP",
    "diastolic_bp": "Diastolic BP",
    "heart_rate": "Heart rate",
    "temperature": "Temperature",
}

VITAL_UNITS = {
    "systolic_bp": "mmHg",
    "diastolic_bp": "mmHg",
    "heart_rate": "bpm",
    "temperature": "°C",
}

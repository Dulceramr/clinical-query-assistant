"""Shared test helpers: a fixed "today" and a factory for clean patients."""
from datetime import date

TODAY = date(2026, 1, 15)


def make_patient(**overrides):
    """A clean, valid patient. Tests override only the field they care about."""
    patient = {
        "patient_id": "001",
        "birth_date": "1980-05-20",
        "visit_1_date": "2025-11-03",
        "visit_2_date": "2025-12-01",
        "systolic_bp": 120,
        "diastolic_bp": 80,
        "heart_rate": 72,
        "temperature": 36.6,
    }
    patient.update(overrides)
    return patient

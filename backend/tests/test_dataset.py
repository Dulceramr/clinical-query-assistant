"""Validating a whole file of patients."""
from pathlib import Path

from app.csv_loader import load_patients
from app.dataset import validate_dataset
from tests.factories import TODAY, make_patient

MOCK_CSV = Path(__file__).parent.parent / "data" / "mock_data.csv"


def rules_of(result):
    return {i.rule for i in result.issues}


def test_duplicate_patient_ids_are_flagged_on_every_copy():
    patients = [make_patient(patient_id="P001"), make_patient(patient_id="P002"),
                make_patient(patient_id="P001")]
    results = validate_dataset(patients, today=TODAY)

    assert "DUPLICATE_PATIENT_ID" in rules_of(results[0])
    assert "DUPLICATE_PATIENT_ID" not in rules_of(results[1])
    assert "DUPLICATE_PATIENT_ID" in rules_of(results[2])


def test_missing_ids_are_not_duplicates_of_each_other():
    patients = [make_patient(patient_id=None), make_patient(patient_id=None)]
    results = validate_dataset(patients, today=TODAY)

    assert rules_of(results[0]) == {"MISSING_PATIENT_ID"}


def test_mock_data_gives_the_expected_results():
    """End-to-end check on the demo file. Each row was designed for one scenario."""
    results = validate_dataset(load_patients(MOCK_CSV.read_bytes()), today=TODAY)

    expected = [
        ("P001", "clean",    set()),
        ("P002", "critical", {"DUPLICATE_PATIENT_ID"}),
        ("P003", "clean",    set()),                                  # no Visit 2 yet
        ("P004", "critical", {"VISIT_DATES_OUT_OF_ORDER"}),
        ("P005", "critical", {"SYSTOLIC_BP_OUT_OF_RANGE", "DIASTOLIC_BP_OUT_OF_RANGE"}),
        ("P006", "critical", {"BIRTH_DATE_IN_FUTURE"}),
        ("P007", "critical", {"MISSING_TEMPERATURE", "HEART_RATE_OUT_OF_RANGE"}),
        ("P008", "critical", {"DIASTOLIC_NOT_BELOW_SYSTOLIC", "SYSTOLIC_BP_OUT_OF_RANGE",
                              "DIASTOLIC_BP_OUT_OF_RANGE"}),
        ("P009", "warning",  {"HEART_RATE_OUT_OF_RANGE", "TEMPERATURE_OUT_OF_RANGE"}),
        ("P010", "critical", {"INVALID_FORMAT_BIRTH_DATE", "INVALID_FORMAT_HEART_RATE"}),
        ("P002", "critical", {"DUPLICATE_PATIENT_ID"}),
    ]
    actual = [(r.patient_id, r.summary.status, rules_of(r)) for r in results]
    assert actual == expected

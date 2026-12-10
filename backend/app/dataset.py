"""Validate a whole file of patients, including rules that need every row."""
from collections import Counter
from dataclasses import dataclass
from datetime import date

from app.rules_config import DEFAULT_VITAL_RANGES, FIELD_LABELS, VitalRange
from app.validator import (
    Issue, PatientSummary, is_missing, patient_id_of, summarize, validate_patient,
)


@dataclass(frozen=True)
class PatientResult:
    row: int                  # 1 = first data row, so users can find it in the file
    patient_id: str
    issues: list[Issue]
    summary: PatientSummary


def validate_dataset(
    patients: list[dict],
    today: date,
    vital_ranges: dict[str, VitalRange] = DEFAULT_VITAL_RANGES,
) -> list[PatientResult]:
    ids = [patient_id_of(p) for p in patients if not is_missing(p.get("patient_id"))]
    id_counts = Counter(ids)

    results = []
    for row, patient in enumerate(patients, start=1):
        pid = patient_id_of(patient)
        issues = validate_patient(patient, today=today, vital_ranges=vital_ranges)

        if not is_missing(patient.get("patient_id")) and id_counts[pid] > 1:
            issues.append(Issue(
                rule="DUPLICATE_PATIENT_ID",
                severity="critical",
                category="invalid_data",
                message=(
                    f"Patient {pid}: this ID appears {id_counts[pid]} times in the file "
                    f"(row {row}). Action: query the site."
                ),
                field="patient_id",
                label=FIELD_LABELS["patient_id"],
                value=pid,
            ))

        results.append(PatientResult(row=row, patient_id=pid, issues=issues,
                                     summary=summarize(issues)))
    return results

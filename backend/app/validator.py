"""Clinical validation rules for patient records."""
from dataclasses import dataclass
from datetime import date

from app.rules_config import DEFAULT_VITAL_RANGES, VITAL_LABELS, VitalRange


@dataclass(frozen=True)
class Issue:
    rule: str        # machine-readable code, e.g. "BIRTH_DATE_IN_FUTURE"
    severity: str    # "critical" (red) or "warning" (yellow)
    message: str     # human-readable text shown in the dashboard


def validate_patient(
    patient: dict,
    today: date,
    vital_ranges: dict[str, VitalRange] = DEFAULT_VITAL_RANGES,
) -> list[Issue]:
    issues: list[Issue] = []

    birth_date = date.fromisoformat(patient["birth_date"])
    if birth_date > today:
        issues.append(Issue(
            rule="BIRTH_DATE_IN_FUTURE",
            severity="critical",
            message=f"Patient {patient['patient_id']}: birth date {birth_date} is in the future.",
        ))

    visit_1 = date.fromisoformat(patient["visit_1_date"])
    visit_2 = date.fromisoformat(patient["visit_2_date"])
    if visit_2 < visit_1:
        issues.append(Issue(
            rule="VISIT_DATES_OUT_OF_ORDER",
            severity="critical",
            message=(
                f"Patient {patient['patient_id']}: Visit 2 date ({visit_2}) "
                f"is before Visit 1 date ({visit_1}). Action required: query the site."
            ),
        ))

    issues.extend(_check_vital_signs(patient, vital_ranges))

    return issues


def _check_vital_signs(patient: dict, vital_ranges: dict[str, VitalRange]) -> list[Issue]:
    issues: list[Issue] = []
    pid = patient["patient_id"]

    for field, vital_range in vital_ranges.items():
        value = patient[field]
        severity = vital_range.classify(value)
        if severity != "normal":
            label, unit = VITAL_LABELS[field]
            action = "query the site" if severity == "critical" else "medical review recommended"
            issues.append(Issue(
                rule=f"{field.upper()}_OUT_OF_RANGE",
                severity=severity,
                message=f"Patient {pid}: {label} of {value} {unit} is out of range. Action: {action}.",
            ))

    if patient["diastolic_bp"] >= patient["systolic_bp"]:
        issues.append(Issue(
            rule="DIASTOLIC_NOT_BELOW_SYSTOLIC",
            severity="critical",
            message=(
                f"Patient {pid}: diastolic BP ({patient['diastolic_bp']}) is not below "
                f"systolic BP ({patient['systolic_bp']}). Values may be swapped. Action: query the site."
            ),
        ))

    return issues

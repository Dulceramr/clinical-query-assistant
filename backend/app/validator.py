"""Clinical validation rules for patient records."""
from dataclasses import dataclass
from datetime import date


@dataclass(frozen=True)
class Issue:
    rule: str        # machine-readable code, e.g. "BIRTH_DATE_IN_FUTURE"
    severity: str    # "critical" (red) or "warning" (yellow)
    message: str     # human-readable text shown in the dashboard


def validate_patient(patient: dict, today: date) -> list[Issue]:
    issues: list[Issue] = []

    birth_date = date.fromisoformat(patient["birth_date"])
    if birth_date > today:
        issues.append(Issue(
            rule="BIRTH_DATE_IN_FUTURE",
            severity="critical",
            message=f"Patient {patient['patient_id']}: birth date {birth_date} is in the future.",
        ))

    return issues

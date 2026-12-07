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

    return issues

"""Clinical validation rules for patient records.

Order of work:
1. Find missing required fields (category "missing_data").
2. Validate only the fields that are present (category "invalid_data").
This way a missing value is reported once, and never crashes another rule.
"""
import math
from dataclasses import dataclass
from datetime import date

from app.rules_config import DEFAULT_VITAL_RANGES, FIELD_LABELS, VITAL_UNITS, VitalRange

REQUIRED_FIELDS = [
    "patient_id", "birth_date", "visit_1_date",
    "systolic_bp", "diastolic_bp", "heart_rate", "temperature",
]
# visit_2_date is optional: the visit may not have happened yet.


@dataclass(frozen=True)
class Issue:
    rule: str        # machine-readable code, e.g. "BIRTH_DATE_IN_FUTURE"
    severity: str    # "critical" (red) or "warning" (yellow)
    category: str    # "missing_data" or "invalid_data"
    message: str     # human-readable text shown in the dashboard


@dataclass(frozen=True)
class PatientSummary:
    status: str              # worst severity: "clean", "warning" or "critical"
    has_missing_data: bool   # UI filter: Missing data
    has_errors: bool         # UI filter: Errors (critical invalid values)
    needs_review: bool       # UI filter: Needs review (warnings)


def is_missing(value) -> bool:
    """None, empty or blank text, and NaN (how pandas shows empty CSV cells)."""
    if value is None:
        return True
    if isinstance(value, float) and math.isnan(value):
        return True
    if isinstance(value, str) and value.strip() == "":
        return True
    return False


def validate_patient(
    patient: dict,
    today: date,
    vital_ranges: dict[str, VitalRange] = DEFAULT_VITAL_RANGES,
) -> list[Issue]:
    def present(field):
        return not is_missing(patient.get(field))

    pid = patient["patient_id"] if present("patient_id") else "(unknown ID)"
    issues: list[Issue] = []

    for field in REQUIRED_FIELDS:
        if not present(field):
            issues.append(Issue(
                rule=f"MISSING_{field.upper()}",
                severity="critical",
                category="missing_data",
                message=f"Patient {pid}: {FIELD_LABELS[field]} is missing. Action: query the site.",
            ))

    if present("birth_date"):
        birth_date = date.fromisoformat(patient["birth_date"])
        if birth_date > today:
            issues.append(Issue(
                rule="BIRTH_DATE_IN_FUTURE",
                severity="critical",
                category="invalid_data",
                message=f"Patient {pid}: birth date {birth_date} is in the future.",
            ))

    if present("visit_1_date") and present("visit_2_date"):
        visit_1 = date.fromisoformat(patient["visit_1_date"])
        visit_2 = date.fromisoformat(patient["visit_2_date"])
        if visit_2 < visit_1:
            issues.append(Issue(
                rule="VISIT_DATES_OUT_OF_ORDER",
                severity="critical",
                category="invalid_data",
                message=(
                    f"Patient {pid}: Visit 2 date ({visit_2}) is before "
                    f"Visit 1 date ({visit_1}). Action required: query the site."
                ),
            ))

    for field, vital_range in vital_ranges.items():
        if not present(field):
            continue
        value = patient[field]
        severity = vital_range.classify(value)
        if severity != "normal":
            action = "query the site" if severity == "critical" else "medical review recommended"
            issues.append(Issue(
                rule=f"{field.upper()}_OUT_OF_RANGE",
                severity=severity,
                category="invalid_data",
                message=(
                    f"Patient {pid}: {FIELD_LABELS[field]} of {value} {VITAL_UNITS[field]} "
                    f"is out of range. Action: {action}."
                ),
            ))

    if present("systolic_bp") and present("diastolic_bp"):
        if patient["diastolic_bp"] >= patient["systolic_bp"]:
            issues.append(Issue(
                rule="DIASTOLIC_NOT_BELOW_SYSTOLIC",
                severity="critical",
                category="invalid_data",
                message=(
                    f"Patient {pid}: diastolic BP ({patient['diastolic_bp']}) is not below "
                    f"systolic BP ({patient['systolic_bp']}). Values may be swapped. "
                    "Action: query the site."
                ),
            ))

    return issues


def summarize(issues: list[Issue]) -> PatientSummary:
    severities = {i.severity for i in issues}
    if "critical" in severities:
        status = "critical"
    elif "warning" in severities:
        status = "warning"
    else:
        status = "clean"

    return PatientSummary(
        status=status,
        has_missing_data=any(i.category == "missing_data" for i in issues),
        has_errors=any(i.category == "invalid_data" and i.severity == "critical" for i in issues),
        needs_review="warning" in severities,
    )

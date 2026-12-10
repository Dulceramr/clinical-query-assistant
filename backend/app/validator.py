"""Clinical validation rules for one patient record.

Order of work:
1. Find missing required fields             -> category "missing_data"
2. Parse the rest (text -> numbers / dates)  -> category "invalid_data" if the format is wrong
3. Apply the clinical rules to parsed values -> category "invalid_data"
Each problem is reported once, and a bad value never crashes another rule.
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
DATE_FIELDS = ["birth_date", "visit_1_date", "visit_2_date"]
NUMBER_FIELDS = ["systolic_bp", "diastolic_bp", "heart_rate", "temperature"]


@dataclass(frozen=True)
class Issue:
    rule: str        # machine-readable code, e.g. "BIRTH_DATE_IN_FUTURE"
    severity: str    # "critical" (red) or "warning" (yellow)
    category: str    # "missing_data" or "invalid_data"
    message: str     # human-readable text shown in the dashboard
    # Details, so the dashboard can show the issue point by point:
    field: str | None = None   # CSV column, e.g. "heart_rate"
    label: str | None = None   # readable name, e.g. "Heart rate"
    value: str | None = None   # value as shown, e.g. "180 bpm" (None if missing)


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


def patient_id_of(patient: dict) -> str:
    value = patient.get("patient_id")
    return "(unknown ID)" if is_missing(value) else str(value).strip()


def _parse_date(value) -> date | None:
    if isinstance(value, date):
        return value
    try:
        return date.fromisoformat(str(value).strip())
    except ValueError:
        return None


def _parse_number(value) -> float | None:
    if isinstance(value, bool):
        return None
    try:
        number = float(str(value).strip())
    except ValueError:
        return None
    return number if math.isfinite(number) else None   # rejects "nan" and "inf"


def validate_patient(
    patient: dict,
    today: date,
    vital_ranges: dict[str, VitalRange] = DEFAULT_VITAL_RANGES,
) -> list[Issue]:
    pid = patient_id_of(patient)
    issues: list[Issue] = []

    # 1. Missing data
    for field in REQUIRED_FIELDS:
        if is_missing(patient.get(field)):
            issues.append(Issue(
                rule=f"MISSING_{field.upper()}",
                severity="critical",
                category="missing_data",
                message=f"Patient {pid}: {FIELD_LABELS[field]} is missing. Action: query the site.",
                field=field,
                label=FIELD_LABELS[field],
            ))

    # 2. Parse present values; only well-formed values reach the clinical rules
    dates: dict[str, date] = {}
    for field in DATE_FIELDS:
        raw = patient.get(field)
        if is_missing(raw):
            continue
        parsed = _parse_date(raw)
        if parsed is None:
            issues.append(_format_issue(pid, field, raw, "is not a valid date. Expected format: YYYY-MM-DD"))
        else:
            dates[field] = parsed

    numbers: dict[str, float] = {}
    for field in NUMBER_FIELDS:
        raw = patient.get(field)
        if is_missing(raw):
            continue
        parsed = _parse_number(raw)
        if parsed is None:
            issues.append(_format_issue(pid, field, raw, "is not a number"))
        else:
            numbers[field] = parsed

    # 3. Clinical rules
    if "birth_date" in dates and dates["birth_date"] > today:
        issues.append(Issue(
            rule="BIRTH_DATE_IN_FUTURE",
            severity="critical",
            category="invalid_data",
            message=f"Patient {pid}: birth date {dates['birth_date']} is in the future.",
            field="birth_date",
            label=FIELD_LABELS["birth_date"],
            value=dates["birth_date"].isoformat(),
        ))

    if "visit_1_date" in dates and "visit_2_date" in dates:
        visit_1, visit_2 = dates["visit_1_date"], dates["visit_2_date"]
        if visit_2 < visit_1:
            issues.append(Issue(
                rule="VISIT_DATES_OUT_OF_ORDER",
                severity="critical",
                category="invalid_data",
                message=(
                    f"Patient {pid}: Visit 2 date ({visit_2}) is before "
                    f"Visit 1 date ({visit_1}). Action required: query the site."
                ),
                field="visit_2_date",
                label="Visit dates",
                value=f"{visit_1} → {visit_2}",
            ))

    for field, vital_range in vital_ranges.items():
        if field not in numbers:
            continue
        severity = vital_range.classify(numbers[field])
        if severity != "normal":
            action = "query the site" if severity == "critical" else "medical review recommended"
            issues.append(Issue(
                rule=f"{field.upper()}_OUT_OF_RANGE",
                severity=severity,
                category="invalid_data",
                message=(
                    f"Patient {pid}: {FIELD_LABELS[field]} of {numbers[field]:g} "
                    f"{VITAL_UNITS[field]} is out of range. Action: {action}."
                ),
                field=field,
                label=FIELD_LABELS[field],
                value=f"{numbers[field]:g} {VITAL_UNITS[field]}",
            ))

    if "systolic_bp" in numbers and "diastolic_bp" in numbers:
        systolic, diastolic = numbers["systolic_bp"], numbers["diastolic_bp"]
        if diastolic >= systolic:
            issues.append(Issue(
                rule="DIASTOLIC_NOT_BELOW_SYSTOLIC",
                severity="critical",
                category="invalid_data",
                message=(
                    f"Patient {pid}: diastolic BP ({diastolic:g}) is not below "
                    f"systolic BP ({systolic:g}). Values may be swapped. Action: query the site."
                ),
                field="diastolic_bp",
                label="Blood pressure",
                value=f"{systolic:g} / {diastolic:g} mmHg",
            ))

    return issues


def _format_issue(pid: str, field: str, raw, problem: str) -> Issue:
    return Issue(
        rule=f"INVALID_FORMAT_{field.upper()}",
        severity="critical",
        category="invalid_data",
        message=f"Patient {pid}: {FIELD_LABELS[field]} '{raw}' {problem}. Action: query the site.",
        field=field,
        label=FIELD_LABELS[field],
        value=str(raw),
    )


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

# Validation Rules

This document defines every rule the validator applies. The code (`backend/app/`) and the tests (`backend/tests/`) follow this document exactly.

> ⚠️ **These values are defaults for a portfolio demo, not medical criteria.**
> In a real clinical trial, validation ranges are defined by the study protocol and the Data Validation Plan, and depend on the study population (e.g. pediatric, elderly, athletes).
> All patient data in this project is synthetic.

## Severity levels

| Level | Meaning | Action |
|---|---|---|
| 🟢 Normal | Typical value for a resting adult | None |
| ⚠️ Warning | Possible value, but unusual | Medical review recommended |
| 🔴 Critical | Very likely a data entry error or an emergency | Query the site |

## Date rules

| Rule | Level | Notes |
|---|---|---|
| `BIRTH_DATE_IN_FUTURE` | 🔴 Critical | Birth date after today |
| `VISIT_DATES_OUT_OF_ORDER` | 🔴 Critical | Visit 2 before Visit 1. Same day is allowed |

## Vital sign ranges (resting adults)

A value is classified like this:

- 🔴 **Critical** if it is below the critical minimum or above the critical maximum
- ⚠️ **Warning** if it is outside the normal range (but not critical)
- 🟢 **Normal** if it is inside the normal range (both ends included)

| Vital sign | Critical min | Normal range | Critical max |
|---|---|---|---|
| Systolic BP (mmHg) | < 70 | 90 – 139 | > 200 |
| Diastolic BP (mmHg) | < 40 | 60 – 89 | > 120 |
| Heart rate (bpm) | < 40 | 60 – 100 | > 150 |
| Temperature (°C) | < 35.0 | 36.0 – 37.9 | > 40.0 |

Example for systolic BP: 69 → 🔴, 70 → ⚠️, 89 → ⚠️, 90 → 🟢, 139 → 🟢, 140 → ⚠️, 200 → ⚠️, 201 → 🔴.

### Cross-field rule

| Rule | Level | Notes |
|---|---|---|
| `DIASTOLIC_NOT_BELOW_SYSTOLIC` | 🔴 Critical | Diastolic ≥ systolic is not physiologically possible. Usually the values were swapped during data entry (80/120 instead of 120/80) |

## Customizing the ranges

Studies can use different ranges (for example, a pediatric study where a heart rate of 120 bpm is normal). The ranges live in one place, `backend/app/rules_config.py`, and the validator accepts custom ones:

```python
pediatric = {**DEFAULT_VITAL_RANGES,
             "heart_rate": VitalRange(critical_min=50, normal_min=70,
                                      normal_max=130, critical_max=200)}

validate_patient(patient, today=today, vital_ranges=pediatric)
```

Invalid ranges (for example, a normal minimum above the normal maximum) are rejected with an error.

🔜 Planned: a "Customize ranges" option in the web interface.

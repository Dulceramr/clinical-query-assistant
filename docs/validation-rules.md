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

## Categories

Every issue has a **severity** (how urgent) and a **category** (what kind of problem):

| Category | Meaning |
|---|---|
| `missing_data` | A required field is empty |
| `invalid_data` | A field has a value, but the value is wrong or unusual |

## Missing data

Required fields: Patient ID, birth date, Visit 1 date, systolic BP, diastolic BP, heart rate, temperature.
**Visit 2 date is optional**, because the visit may not have happened yet.

| Rule | Level | Notes |
|---|---|---|
| `MISSING_<FIELD>` (e.g. `MISSING_TEMPERATURE`) | 🔴 Critical | The site must be queried to complete the record |

A value counts as missing when it is absent, empty, only spaces, or `NaN` (how pandas shows an empty CSV cell).
Missing fields are checked first. The other rules only validate the fields that are present, so a missing value is reported once and never breaks another rule.

## Value formats

CSV files contain text, so every value is converted before the clinical rules run.

| Rule | Level | Notes |
|---|---|---|
| `INVALID_FORMAT_<FIELD>` for dates | 🔴 Critical | Dates must use ISO format `YYYY-MM-DD`. Other formats are not guessed: `03/04/2025` could be March 4 or April 3 |
| `INVALID_FORMAT_<FIELD>` for vital signs | 🔴 Critical | The value must be a number (e.g. `seventy`, `72 bpm`, `nan` or `inf` are rejected) |

A value with a wrong format is reported once and skipped by the other rules.

## Dataset rules

| Rule | Level | Notes |
|---|---|---|
| `DUPLICATE_PATIENT_ID` | 🔴 Critical | The same Patient ID appears in more than one row. Every copy is flagged. Missing IDs are not counted as duplicates |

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

## CSV file requirements

- Encoding: **UTF-8** (in Excel: *Save As* > *CSV UTF-8*)
- Required columns (case and spaces are ignored): `Patient_ID`, `Birth_Date`, `Visit_1_Date`, `Visit_2_Date`, `Systolic_BP`, `Diastolic_BP`, `Heart_Rate`, `Temperature`
- Extra columns are allowed and ignored
- Values are read as text, so IDs like `001` keep their leading zeros

If the file cannot be used at all (empty, wrong encoding, missing columns, no rows, not a CSV), the user gets a clear message instead of a crash.

Demo file: [`backend/data/mock_data.csv`](../backend/data/mock_data.csv). Each row was designed for one scenario, and a test checks the expected result for every row.

## Patient summary and dashboard filters

Each patient gets a summary that drives the traffic light and the filter buttons:

| Field | Used for |
|---|---|
| `status`: `clean`, `warning` or `critical` (worst severity wins) | 🟢 / ⚠️ / 🔴 traffic light |
| `has_missing_data` | 🔵 **Missing data** filter |
| `has_errors` (critical `invalid_data`) | 🔴 **Errors** filter |
| `needs_review` (any warning) | ⚠️ **Needs review** filter |

A patient can appear in several filters. For example, a patient with a missing temperature and a heart rate of 110 bpm appears in both **Missing data** and **Needs review**.

## Customizing the ranges

Studies can use different ranges (for example, a pediatric study where a higher heart rate is normal).

**In the web interface:** click **Customize ranges**, edit the values and click **Apply**. The current data is validated again with the new ranges, and a **Custom ranges applied** label is shown. **Reset to defaults** goes back to the values above. Invalid values (empty, or not in order from low to high) are shown in red and cannot be applied.

**In the API:**

| Endpoint | How to send custom ranges |
|---|---|
| `GET /api/vital-ranges` | Returns the default ranges |
| `POST /api/validate` | Form field `vital_ranges` with JSON, next to the file |
| `POST /api/demo` | JSON body `{"vital_ranges": {...}}` |

```json
{"heart_rate": {"critical_min": 40, "normal_min": 60, "normal_max": 130, "critical_max": 150}}
```

Only the vital signs you send are changed; the others keep their defaults. Every response includes the ranges that were used (`vital_ranges`) and whether they were customized (`custom_ranges`), so results can always be traced back to their ranges.

**In code:** ranges live in `backend/app/rules_config.py`, and `validate_patient(..., vital_ranges=...)` accepts custom ones.

Invalid ranges (unknown vital sign, values not in order, infinity or NaN) are rejected with a clear error.

## Exporting results

**Export CSV** downloads what is on screen (the current filter) as a query log: one row per issue, and one row saying "No issues found" for each clean patient.

| Column | Content |
|---|---|
| Row, Patient ID, Patient status | Where to find the patient in the original file |
| Severity, Category, Rule, Issue | The issue found |
| Draft query (AI) | The AI draft for that patient, if drafts were generated |
| Ranges | `Default`, or every custom range written out, so each result can be traced back to its ranges |

The file is safe to open in Excel:

- **CSV injection protection:** a cell that starts with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe, so Excel shows it as text instead of running it as a formula (OWASP recommendation). For example, a Patient ID of `=HYPERLINK(...)` is exported as `'=HYPERLINK(...)`.
- **UTF-8 with BOM**, so accents and `°C` display correctly.
- Values with commas, quotes or line breaks are quoted (RFC 4180).

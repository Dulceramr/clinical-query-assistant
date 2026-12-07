// Helpers for the "Customize ranges" form. Inputs hold text; the API wants numbers.
// Same vital signs as the backend (backend/app/rules_config.py).
export const VITAL_FIELDS = ['systolic_bp', 'diastolic_bp', 'heart_rate', 'temperature']
export const RANGE_KEYS = ['critical_min', 'normal_min', 'normal_max', 'critical_max']
export const RANGE_KEY_LABELS = {
  critical_min: 'critical min',
  normal_min: 'normal min',
  normal_max: 'normal max',
  critical_max: 'critical max',
}

const toText = (values) => Object.fromEntries(RANGE_KEYS.map((k) => [k, String(values[k])]))

/** API list of ranges -> { heart_rate: { critical_min: "40", ... }, ... } */
export function rangesToForm(ranges) {
  return Object.fromEntries(ranges.map((r) => [r.field, toText(r)]))
}

/** Payload { heart_rate: { critical_min: 40, ... } } -> form values */
export function payloadToForm(payload) {
  return Object.fromEntries(Object.entries(payload).map(([field, values]) => [field, toText(values)]))
}

/** Returns an error message for one vital sign row, or null if it is valid. */
export function validateRangeRow(row) {
  const numbers = RANGE_KEYS.map((k) => (row[k].trim() === '' ? NaN : Number(row[k])))
  if (numbers.some((n) => !Number.isFinite(n))) return 'All four values are required.'
  const inOrder = numbers.every((n, i) => i === 0 || numbers[i - 1] <= n)
  return inOrder
    ? null
    : 'Values must go from low to high: critical min ≤ normal min ≤ normal max ≤ critical max.'
}

/** Form values -> payload for the API. */
export function formToPayload(form) {
  return Object.fromEntries(Object.entries(form).map(([field, row]) => [
    field, Object.fromEntries(RANGE_KEYS.map((k) => [k, Number(row[k])])),
  ]))
}

/** True if the form has exactly the default values. */
export function isSameAsDefaults(form, defaults) {
  return JSON.stringify(formToPayload(form)) === JSON.stringify(formToPayload(rangesToForm(defaults)))
}

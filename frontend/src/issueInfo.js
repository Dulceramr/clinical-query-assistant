// Turns a validation issue into what a reader needs at a glance: a short tag,
// a plain explanation, the ranges used (for vital signs) and a recommended action.
// This text comes from our own rules, not from AI, so it is always accurate.

const DATE_FIELDS = new Set(['birth_date', 'visit_1_date', 'visit_2_date'])
const QUERY_SITE = 'Ask the site to check the source documents and confirm or correct the value.'

const RULES = [
  [/^MISSING_/, () => ({
    tag: 'Missing',
    explanation: 'This required field is empty.',
    action: 'Ask the site to enter the value from the source documents.',
  })],
  [/^INVALID_FORMAT_/, (issue) => ({
    tag: 'Invalid format',
    explanation: DATE_FIELDS.has(issue.field)
      ? 'Dates must use the YYYY-MM-DD format, for example 1980-05-20.'
      : 'This field must be a number.',
    action: QUERY_SITE,
  })],
  [/^BIRTH_DATE_IN_FUTURE$/, () => ({
    tag: 'Future date',
    explanation: 'A birth date cannot be later than today.',
    action: QUERY_SITE,
  })],
  [/^VISIT_DATES_OUT_OF_ORDER$/, () => ({
    tag: 'Out of order',
    explanation: 'Visit 2 cannot happen before Visit 1.',
    action: 'Ask the site to confirm both visit dates.',
  })],
  [/^DIASTOLIC_NOT_BELOW_SYSTOLIC$/, () => ({
    tag: 'Values swapped?',
    explanation: 'Diastolic pressure must be lower than systolic. The two values may have been entered the other way round.',
    action: 'Ask the site to confirm both blood pressure values.',
  })],
  [/^DUPLICATE_PATIENT_ID$/, () => ({
    tag: 'Duplicate ID',
    explanation: 'The same patient ID appears more than once in the file.',
    action: 'Ask the site which record is correct.',
  })],
  [/_OUT_OF_RANGE$/, (issue) => issue.severity === 'critical'
    ? {
        tag: 'Critical range',
        explanation: 'The value is in the critical range for this study.',
        action: QUERY_SITE,
      }
    : {
        tag: 'Outside normal',
        explanation: 'The value is outside the normal range, but not critical.',
        action: 'Flag for medical review. A site query may not be needed.',
      }],
]

const SEVERITY_TAGS = { critical: 'Critical', warning: 'Review' }

/** `vitalRanges` is the `vital_ranges` list from the API response. */
export function describeIssue(issue, vitalRanges = []) {
  const match = RULES.find(([pattern]) => pattern.test(issue.rule))
  if (!match) {
    return { tag: SEVERITY_TAGS[issue.severity] ?? 'Issue', explanation: issue.message, action: null, range: null }
  }
  return { ...match[1](issue), range: rangeText(issue, vitalRanges) }
}

function rangeText(issue, vitalRanges) {
  if (!issue.rule.endsWith('_OUT_OF_RANGE')) return null
  const range = vitalRanges.find((r) => r.field === issue.field)
  if (!range) return null
  const n = (value) => Number(value).toString()
  return `Normal ${n(range.normal_min)}–${n(range.normal_max)} ${range.unit} · ` +
    `critical below ${n(range.critical_min)} or above ${n(range.critical_max)}`
}

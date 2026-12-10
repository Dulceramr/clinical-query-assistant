// One short, neutral query per issue, to paste into the EDC field that has the problem.
// Neutral means it states the fact and asks to check the source; it never suggests the answer.
// Built from the validation results with templates: no AI, always the same wording.

const VERIFY = 'Please verify against the source documents and correct or confirm.'

const QUERIES = [
  [/^MISSING_/, (i) => `${i.label} is missing. Please enter the value from the source documents, or confirm it was not done.`],
  [/^INVALID_FORMAT_/, (i) => i.field?.endsWith('date')
    ? `${i.label} "${i.value}" is not a valid date (YYYY-MM-DD). Please correct it according to the source documents.`
    : `${i.label} "${i.value}" is not a number. Please enter the numeric value according to the source documents.`],
  [/^BIRTH_DATE_IN_FUTURE$/, (i) => `${i.label} ${i.value} is in the future. ${VERIFY}`],
  [/^VISIT_DATES_OUT_OF_ORDER$/, (i) => {
    const [visit1, visit2] = String(i.value).split(' → ')
    return `Visit 2 date (${visit2}) is before Visit 1 date (${visit1}). Please verify both dates against the source documents.`
  }],
  [/^DIASTOLIC_NOT_BELOW_SYSTOLIC$/, (i) => {
    const [, systolic, diastolic, unit] = String(i.value).match(/^(\S+) \/ (\S+) (.+)$/) ?? []
    return `Diastolic BP (${diastolic} ${unit}) is not lower than systolic BP (${systolic} ${unit}). ` +
      'Please verify both values against the source documents.'
  }],
  [/^DUPLICATE_PATIENT_ID$/, (i) => `Patient ID ${i.value} appears in more than one record. Please confirm which record is correct.`],
  [/_OUT_OF_RANGE$/, (i, ranges) => {
    const range = ranges.find((r) => r.field === i.field)
    const expected = range ? ` (${Number(range.normal_min)}–${Number(range.normal_max)} ${range.unit})` : ''
    return `${i.label} is ${i.value}, outside the expected range${expected}. ${VERIFY}`
  }],
]

/** The EDC query text, or null when the issue is for medical review, not for the site. */
export function edcQuery(issue, vitalRanges = []) {
  const isOutOfRange = issue.rule.endsWith('_OUT_OF_RANGE')
  if (isOutOfRange && issue.severity !== 'critical') return null
  const match = issue.label && QUERIES.find(([pattern]) => pattern.test(issue.rule))
  if (!match) return `${issue.message} ${VERIFY}`
  return match[1](issue, vitalRanges)
}

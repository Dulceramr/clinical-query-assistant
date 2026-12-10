// Ready-to-paste emails a CRA sends after reviewing the data.
// They are built from the validation results with templates, not with AI:
// free, instant, and they always say exactly what the rules found.
import { describeIssue } from './issueInfo'
import { DEFAULT_SIGNATURE, formatSignature } from './signature'

const STUDY = 'DEMO-001'
const SITE = 'Site 001'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const BUSINESS_DAYS_TO_RESPOND = 5
const DEFAULT_SIGNATURE_TEXT = formatSignature(DEFAULT_SIGNATURE)
const SYNTHETIC_NOTE = 'Note: this email was generated from synthetic data in a demo application.'

export function formatDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`
}

/** Today plus 5 business days (weekends skipped). */
export function dueDate(today, businessDays = BUSINESS_DAYS_TO_RESPOND) {
  const date = new Date(today)
  let left = businessDays
  while (left > 0) {
    date.setDate(date.getDate() + 1)
    const day = date.getDay()
    if (day !== 0 && day !== 6) left -= 1
  }
  return date
}

const isOutOfRange = (issue) => issue.rule.endsWith('_OUT_OF_RANGE')
// Outside normal but not critical: medical review, not a site query.
const needsSiteQuery = (issue) => !(isOutOfRange(issue) && issue.severity !== 'critical')
const looksSwapped = (patient) => patient.issues.some((i) => i.rule === 'DIASTOLIC_NOT_BELOW_SYSTOLIC')
const BP_FIELDS = new Set(['systolic_bp', 'diastolic_bp'])

const patientName = (patient) => `${patient.patient_id} (row ${patient.row})`
const shown = (issue) => issue.value ?? 'not recorded'

const SITE_REQUESTS = [
  [/^MISSING_/, () => 'Please enter the value from the source documents.'],
  [/^INVALID_FORMAT_/, (issue) => issue.field?.endsWith('date')
    ? 'Please check the source and enter it as YYYY-MM-DD.'
    : 'Please check the source and enter it as a number.'],
  [/^VISIT_DATES_OUT_OF_ORDER$/, () => 'Please confirm both visit dates.'],
  [/^DIASTOLIC_NOT_BELOW_SYSTOLIC$/, () => 'Please confirm both values; they may have been entered the other way round.'],
  [/^DUPLICATE_PATIENT_ID$/, () => 'Please confirm which record is correct.'],
]

function siteLine(issue) {
  if (!issue.label) return `- ${issue.message}`
  const { tag } = describeIssue(issue)
  const lowerTag = tag[0].toLowerCase() + tag.slice(1) // keeps "ID" in capitals
  const request = SITE_REQUESTS.find(([pattern]) => pattern.test(issue.rule))?.[1](issue)
    ?? 'Please verify against the source documents and correct or confirm.'
  const value = issue.value === null || issue.value === undefined
    ? 'not recorded.'
    : `${issue.value} (${lowerTag}).`
  return `- ${issue.label}: ${value} ${request}`
}

/** Follow-up email to the site: every open data query, grouped by patient. */
export function buildFollowUpEmail(patients, { today = new Date(), signature = DEFAULT_SIGNATURE_TEXT } = {}) {
  const toQuery = patients
    .map((patient) => ({ patient, issues: patient.issues.filter(needsSiteQuery) }))
    .filter(({ issues }) => issues.length > 0)
  if (toQuery.length === 0) return null

  const due = formatDate(dueDate(today))
  const count = `${toQuery.length} patient${toQuery.length === 1 ? '' : 's'}`
  const sections = toQuery.map(({ patient, issues }) =>
    [patientName(patient), ...issues.map(siteLine)].join('\n'))

  return {
    subject: `${STUDY} · ${SITE} · Open data queries (${count}) · response due ${due}`,
    body: [
      'Dear [Site coordinator name],',
      `Thank you for your support with study ${STUDY}. During the data review on ${formatDate(today)} ` +
        `we found the following items that need your attention (${count}):`,
      ...sections,
      `Please review them against the source documents and update the EDC by ${due}. ` +
        'Let me know if you have any questions.',
      `Kind regards,\n${signature}`,
      SYNTHETIC_NOTE,
    ].join('\n\n'),
  }
}

// Vital signs outside the range ("critical" or "warning"). Blood pressure that
// looks swapped is a data error for the site, not a clinical finding.
function clinicalFindings(patients, severity) {
  return patients.flatMap((patient) => patient.issues
    .filter((issue) => isOutOfRange(issue) && (issue.severity === 'critical') === (severity === 'critical'))
    .filter((issue) => !(looksSwapped(patient) && BP_FIELDS.has(issue.field)))
    .map((issue) => ({ patient, issue })))
}

function findingLine({ patient, issue }, vitalRanges) {
  const range = describeIssue(issue, vitalRanges).range
  return `- ${patientName(patient)}: ${issue.label} ${shown(issue)}${range ? ` (${range})` : ''}`
}

/** Escalation to the medical monitor: critical vital signs are a possible safety issue. */
export function buildEscalationEmail(patients, { today = new Date(), vitalRanges = [], signature = DEFAULT_SIGNATURE_TEXT } = {}) {
  const criticalFindings = clinicalFindings(patients, 'critical')
  if (criticalFindings.length === 0) return null

  const critical = criticalFindings.map((f) => findingLine(f, vitalRanges))
  const outsideNormal = clinicalFindings(patients, 'warning').map((f) => findingLine(f, vitalRanges))
  const criticalPatients = new Set(criticalFindings.map((f) => f.patient.row)).size
  const count = `${criticalPatients} patient${criticalPatients === 1 ? '' : 's'}`

  return {
    subject: `URGENT · ${STUDY} · ${SITE} · Critical values for medical review (${count})`,
    body: [
      'Dear [Medical monitor name],',
      `During the data review for study ${STUDY}, ${SITE} on ${formatDate(today)}, ` +
        'the following values were in the critical range:',
      critical.join('\n'),
      ...(outsideNormal.length > 0
        ? ['For your information, these values were outside the normal range but not critical:', outsideNormal.join('\n')]
        : []),
      'The site has been asked to verify the values against the source documents. Please advise ' +
        'whether any of them should be assessed as an adverse event.',
      `Kind regards,\n${signature}`,
      SYNTHETIC_NOTE,
    ].join('\n\n'),
  }
}

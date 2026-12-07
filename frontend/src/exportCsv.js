// Builds the CSV report: one row per issue (a "query log"), safe to open in Excel.

export const CSV_HEADER = [
  'Row', 'Patient ID', 'Patient status', 'Severity', 'Category', 'Rule', 'Issue',
  'Draft query (AI)', 'Ranges',
]

// Excel runs a cell as a formula if it starts with one of these (OWASP: CSV injection).
const FORMULA_START = /^[=+\-@\t\r]/

/** Neutralizes formulas by adding a leading apostrophe, so Excel shows them as text. */
export function sanitizeCell(value) {
  const text = String(value)
  return typeof value === 'string' && FORMULA_START.test(text) ? `'${text}` : text
}

function quote(text) {
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** Rows -> CSV text. BOM first so Excel reads UTF-8 (accents, °C); CRLF line endings. */
export function toCsv(rows) {
  const body = rows.map((row) => row.map((cell) => quote(sanitizeCell(cell))).join(',')).join('\r\n')
  return `﻿${body}\r\n`
}

export function buildReportRows(patients, { aiQueries = [], ranges = '' }) {
  // By row number, because patient IDs can be duplicated.
  const draftByRow = new Map(aiQueries.map((q) => [q.row, q.query]))
  const rows = [CSV_HEADER]

  for (const p of patients) {
    const draft = draftByRow.get(p.row) ?? ''
    if (p.issues.length === 0) {
      rows.push([p.row, p.patient_id, p.status, '', '', '', 'No issues found', draft, ranges])
    }
    for (const issue of p.issues) {
      rows.push([p.row, p.patient_id, p.status, issue.severity, issue.category, issue.rule,
        issue.message, draft, ranges])
    }
  }
  return rows
}

/** "Default", or every custom range written out, so results can be traced to their ranges. */
export function rangesSummary(result) {
  if (!result.custom_ranges) return 'Default'
  const parts = result.vital_ranges.map((r) =>
    `${r.label} normal ${r.normal_min}-${r.normal_max}, critical <${r.critical_min} or >${r.critical_max} ${r.unit}`)
  return `Custom: ${parts.join('; ')}`
}

export function reportFilename(filterId, date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `clinical-query-report-${day}${filterId === 'all' ? '' : `-${filterId}`}.csv`
}

export function downloadCsv(filename, content) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

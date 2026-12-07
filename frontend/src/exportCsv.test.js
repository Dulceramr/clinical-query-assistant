import { expect, test } from 'vitest'
import {
  CSV_HEADER, buildReportRows, rangesSummary, reportFilename, sanitizeCell, toCsv,
} from './exportCsv'
import demoResponse from './test/demoResponse.json'

const patients = demoResponse.patients
const byId = (id) => patients.filter((p) => p.patient_id === id)

// --- CSV injection: a cell starting with these characters can run as a formula in Excel ---

test.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tdata', '\rdata'])(
  'cell %j is neutralized with a leading apostrophe', (value) => {
    expect(sanitizeCell(value)).toBe(`'${value}`)
  })

test('a real formula attack is neutralized', () => {
  const attack = '=HYPERLINK("http://evil.example.com","Click")'
  expect(sanitizeCell(attack).startsWith("'=")).toBe(true)
})

test('normal text is not changed', () => {
  expect(sanitizeCell('Patient P007: Temperature is missing.')).toBe('Patient P007: Temperature is missing.')
})

test('numbers we create are not changed', () => {
  expect(sanitizeCell(7)).toBe('7')
})

// --- CSV format ---

test('values with commas, quotes or line breaks are quoted', () => {
  const csv = toCsv([['a,b', 'say "hi"', 'line1\nline2', 'plain']])
  expect(csv).toBe('﻿"a,b","say ""hi""","line1\nline2",plain\r\n')
})

test('starts with a BOM so Excel reads accents and °C correctly', () => {
  expect(toCsv([['°C']]).startsWith('﻿')).toBe(true)
})

test('injection is checked before quoting', () => {
  expect(toCsv([['=1,2']])).toBe('﻿"\'=1,2"\r\n')
})

// --- Report rows ---

test('first row is the header', () => {
  expect(buildReportRows([], {})[0]).toEqual(CSV_HEADER)
})

test('one row per issue', () => {
  const rows = buildReportRows(byId('P007'), {}).slice(1)

  expect(rows).toHaveLength(2)
  expect(rows[0].slice(0, 7)).toEqual([
    7, 'P007', 'critical', 'critical', 'missing_data', 'MISSING_TEMPERATURE',
    'Patient P007: Temperature is missing. Action: query the site.',
  ])
})

test('a clean patient gets one row saying so', () => {
  const rows = buildReportRows(byId('P001'), {}).slice(1)

  expect(rows).toHaveLength(1)
  expect(rows[0].slice(0, 7)).toEqual([1, 'P001', 'clean', '', '', '', 'No issues found'])
})

test('AI drafts go to the right patient, even with duplicate IDs', () => {
  const aiQueries = [{ row: 11, patient_id: 'P002', query: 'Please check the duplicate ID in row 11.' }]
  const rows = buildReportRows(byId('P002'), { aiQueries }).slice(1)

  expect(rows.find((r) => r[0] === 2)[7]).toBe('')
  expect(rows.find((r) => r[0] === 11)[7]).toBe('Please check the duplicate ID in row 11.')
})

test('every row says which ranges were used', () => {
  const rows = buildReportRows(byId('P001'), { ranges: 'Default' }).slice(1)
  expect(rows[0][8]).toBe('Default')
})

test('the full demo report has one row per issue plus clean patients', () => {
  const issues = patients.reduce((n, p) => n + Math.max(p.issues.length, 1), 0)
  expect(buildReportRows(patients, {})).toHaveLength(issues + 1)
})

// --- Ranges and file name ---

test('default ranges are described as "Default"', () => {
  expect(rangesSummary(demoResponse)).toBe('Default')
})

test('custom ranges are written out so results can be traced', () => {
  const custom = {
    ...demoResponse,
    custom_ranges: true,
    vital_ranges: [{ field: 'heart_rate', label: 'Heart rate', unit: 'bpm',
      critical_min: 40, normal_min: 60, normal_max: 130, critical_max: 150 }],
  }
  expect(rangesSummary(custom)).toBe('Custom: Heart rate normal 60-130, critical <40 or >150 bpm')
})

test('file name has the date and the filter', () => {
  const day = new Date(2026, 0, 15)
  expect(reportFilename('all', day)).toBe('clinical-query-report-2026-01-15.csv')
  expect(reportFilename('missing', day)).toBe('clinical-query-report-2026-01-15-missing.csv')
})

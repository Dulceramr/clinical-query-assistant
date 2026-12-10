import { expect, test } from 'vitest'
import { edcQuery } from './edcQueries'
import demoResponse from './demo/demoResponse.json'

const ranges = demoResponse.vital_ranges
const issue = (id, rule) => demoResponse.patients
  .find((p) => p.patient_id === id).issues.find((i) => i.rule === rule)

test.each([
  ['P007', 'MISSING_TEMPERATURE',
    'Temperature is missing. Please enter the value from the source documents, or confirm it was not done.'],
  ['P010', 'INVALID_FORMAT_BIRTH_DATE',
    'Birth date "15/03/1988" is not a valid date (YYYY-MM-DD). Please correct it according to the source documents.'],
  ['P010', 'INVALID_FORMAT_HEART_RATE',
    'Heart rate "seventy" is not a number. Please enter the numeric value according to the source documents.'],
  ['P006', 'BIRTH_DATE_IN_FUTURE',
    'Birth date 2099-01-01 is in the future. Please verify against the source documents and correct or confirm.'],
  ['P004', 'VISIT_DATES_OUT_OF_ORDER',
    'Visit 2 date (2025-11-10) is before Visit 1 date (2025-11-15). Please verify both dates against the source documents.'],
  ['P008', 'DIASTOLIC_NOT_BELOW_SYSTOLIC',
    'Diastolic BP (120 mmHg) is not lower than systolic BP (80 mmHg). Please verify both values against the source documents.'],
  ['P002', 'DUPLICATE_PATIENT_ID',
    'Patient ID P002 appears in more than one record. Please confirm which record is correct.'],
  ['P005', 'SYSTOLIC_BP_OUT_OF_RANGE',
    'Systolic BP is 210 mmHg, outside the expected range (90–139 mmHg). Please verify against the source documents and correct or confirm.'],
])('%s %s: one short, neutral query for that field', (id, rule, expected) => {
  expect(edcQuery(issue(id, rule), ranges)).toBe(expected)
})

test('values outside normal but not critical go to medical review, so there is no site query', () => {
  expect(edcQuery(issue('P009', 'HEART_RATE_OUT_OF_RANGE'), ranges)).toBeNull()
})

test('without the ranges, the query still makes sense', () => {
  expect(edcQuery(issue('P005', 'SYSTOLIC_BP_OUT_OF_RANGE')))
    .toBe('Systolic BP is 210 mmHg, outside the expected range. Please verify against the source documents and correct or confirm.')
})

test('every query is short enough for an EDC query box and never says what the value "should" be', () => {
  for (const patient of demoResponse.patients) {
    for (const i of patient.issues) {
      const text = edcQuery(i, ranges)
      if (text === null) continue
      expect(text.length).toBeLessThanOrEqual(200)
      expect(text).not.toMatch(/should be|must be/i)
    }
  }
})

test('an unknown rule from a newer server falls back to its message', () => {
  expect(edcQuery({ rule: 'NEW_RULE', severity: 'critical', message: 'Weight is negative.' }))
    .toBe('Weight is negative. Please verify against the source documents and correct or confirm.')
})

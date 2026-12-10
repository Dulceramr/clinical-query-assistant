import { describe, expect, test } from 'vitest'
import { describeIssue } from './issueInfo'
import demoResponse from './demo/demoResponse.json'

const RANGES = demoResponse.vital_ranges
const issue = (rule, extra = {}) => ({ rule, severity: 'critical', category: 'invalid_data', message: 'Text.', ...extra })

describe('describeIssue: a short tag, an explanation and a recommended action', () => {
  test.each([
    ['MISSING_TEMPERATURE', 'Missing'],
    ['INVALID_FORMAT_HEART_RATE', 'Invalid format'],
    ['BIRTH_DATE_IN_FUTURE', 'Future date'],
    ['VISIT_DATES_OUT_OF_ORDER', 'Out of order'],
    ['DIASTOLIC_NOT_BELOW_SYSTOLIC', 'Values swapped?'],
    ['DUPLICATE_PATIENT_ID', 'Duplicate ID'],
  ])('%s → "%s"', (rule, tag) => {
    const info = describeIssue(issue(rule), RANGES)
    expect(info.tag).toBe(tag)
    expect(info.explanation).toBeTruthy()
    expect(info.action).toBeTruthy()
  })

  test('date and number format problems are explained differently', () => {
    expect(describeIssue(issue('INVALID_FORMAT_BIRTH_DATE', { field: 'birth_date' }), RANGES).explanation)
      .toMatch(/YYYY-MM-DD/)
    expect(describeIssue(issue('INVALID_FORMAT_HEART_RATE', { field: 'heart_rate' }), RANGES).explanation)
      .toMatch(/number/i)
  })

  test('an out-of-range value shows the ranges used', () => {
    const info = describeIssue(issue('HEART_RATE_OUT_OF_RANGE', { field: 'heart_rate' }), RANGES)
    expect(info.tag).toBe('Critical range')
    expect(info.range).toBe('Normal 60–100 bpm · critical below 40 or above 150')
  })

  test('a warning outside the normal range recommends medical review, not a site query', () => {
    const info = describeIssue(issue('HEART_RATE_OUT_OF_RANGE', { field: 'heart_rate', severity: 'warning' }), RANGES)
    expect(info.tag).toBe('Outside normal')
    expect(info.action).toMatch(/medical review/i)
  })

  test('an unknown rule falls back to the server message', () => {
    const info = describeIssue(issue('SOMETHING_NEW', { message: 'Patient X: new check.' }), RANGES)
    expect(info.explanation).toBe('Patient X: new check.')
    expect(info.tag).toBe('Critical')
  })
})

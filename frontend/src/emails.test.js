import { describe, expect, test } from 'vitest'
import { buildEscalationEmail, buildFollowUpEmail, dueDate, formatDate } from './emails'
import demoResponse from './demo/demoResponse.json'

const patients = demoResponse.patients
const TODAY = new Date(2026, 11, 10) // 10 Dec 2026 (months start at 0)

describe('dates', () => {
  test('formats dates the way they read in a clinical email', () => {
    expect(formatDate(TODAY)).toBe('10 Dec 2026')
  })

  test('the response is due 5 business days later, skipping the weekend', () => {
    // Thursday 10 Dec → Thursday 17 Dec
    expect(formatDate(dueDate(TODAY))).toBe('17 Dec 2026')
  })
})

describe('site follow-up email', () => {
  const email = buildFollowUpEmail(patients, { today: TODAY })

  test('the subject says the study, site, how many patients and the due date', () => {
    expect(email.subject).toBe(
      'DEMO-001 · Site 001 · Open data queries (8 patients) · response due 17 Dec 2026',
    )
  })

  test('lists each patient with an issue the site has to fix, point by point', () => {
    expect(email.body).toContain('P007 (row 7)')
    expect(email.body).toContain('- Temperature: not recorded. Please enter the value from the source documents.')
    expect(email.body).toContain('- Heart rate: seventy (invalid format).')
    expect(email.body).toContain('P002 (row 2)')
    expect(email.body).toContain('P002 (row 11)')
    expect(email.body).toContain('- Patient ID: P002 (duplicate ID).')
  })

  test('values outside the normal range but not critical go to medical review, not to the site', () => {
    expect(email.body).not.toContain('P009')
    expect(email.body).not.toContain('110 bpm')
  })

  test('uses subject IDs only, says the data is synthetic and has placeholders to fill in', () => {
    expect(email.body).toMatch(/^Dear \[Site coordinator name\],/)
    expect(email.body).toContain('by 17 Dec 2026')
    expect(email.body).toContain('[Your name]')
    expect(email.body).toMatch(/synthetic data/i)
  })

  test('returns null when there is nothing to ask the site', () => {
    const clean = patients.filter((p) => p.issues.length === 0)
    expect(buildFollowUpEmail(clean, { today: TODAY })).toBeNull()
  })
})

describe('escalation email to the medical monitor', () => {
  const email = buildEscalationEmail(patients, { today: TODAY, vitalRanges: demoResponse.vital_ranges })

  test('is marked urgent and lists the critical values', () => {
    expect(email.subject).toBe('URGENT · DEMO-001 · Site 001 · Critical values for medical review (1 patient)')
    expect(email.body).toMatch(/^Dear \[Medical monitor name\],/)
    expect(email.body).toContain('- P005 (row 5): Systolic BP 210 mmHg')
    expect(email.body).toContain('Normal 90–139 mmHg · critical below 70 or above 200')
  })

  test('adds values outside the normal range for information', () => {
    expect(email.body).toContain('- P009 (row 9): Heart rate 105 bpm')
    expect(email.body).toContain('- P009 (row 9): Temperature 38.2 °C')
  })

  test('data errors are not safety issues, so they stay out of it', () => {
    expect(email.body).not.toContain('P010')
    expect(email.body).not.toContain('P004')
  })

  test('blood pressure that looks swapped is a data error, not a clinical finding', () => {
    expect(email.body).not.toContain('P008')
  })

  test('returns null when there are no critical values', () => {
    const noCritical = patients.filter((p) => p.patient_id !== 'P005')
    expect(buildEscalationEmail(noCritical, { today: TODAY, vitalRanges: demoResponse.vital_ranges })).toBeNull()
  })
})

test('a critical value is still escalated when the same patient also has swapped blood pressure', () => {
  const p008 = patients.find((p) => p.patient_id === 'P008')
  const withCriticalHeartRate = {
    ...p008,
    issues: [...p008.issues, { rule: 'HEART_RATE_OUT_OF_RANGE', severity: 'critical', field: 'heart_rate', label: 'Heart rate', value: '180 bpm', message: '' }],
  }
  const email = buildEscalationEmail([withCriticalHeartRate], { today: TODAY })
  expect(email.body).toContain('- P008 (row 8): Heart rate 180 bpm')
  expect(email.body).not.toContain('Systolic BP')
})

describe('signature', () => {
  test('both emails end with the signature of the person who sends them', () => {
    const options = { today: TODAY, vitalRanges: demoResponse.vital_ranges, signature: 'Dulce Ramírez\nClinical Research Associate\nAcme CRO' }
    for (const email of [buildFollowUpEmail(patients, options), buildEscalationEmail(patients, options)]) {
      expect(email.body).toContain('Kind regards,\nDulce Ramírez\nClinical Research Associate\nAcme CRO')
      expect(email.body).not.toContain('[Your name]')
    }
  })
})

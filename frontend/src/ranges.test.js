import { expect, test } from 'vitest'
import { formToPayload, rangesToForm, validateRangeRow } from './ranges'
import defaults from './test/vitalRanges.json'

const row = (critical_min, normal_min, normal_max, critical_max) =>
  ({ critical_min, normal_min, normal_max, critical_max })

test('turns the API ranges into form values (text, as inputs use)', () => {
  expect(rangesToForm(defaults).heart_rate).toEqual(row('40', '60', '100', '150'))
})

test('a valid row has no error', () => {
  expect(validateRangeRow(row('40', '60', '100', '150'))).toBeNull()
})

test('equal values are allowed', () => {
  expect(validateRangeRow(row('40', '40', '150', '150'))).toBeNull()
})

test('decimals are allowed', () => {
  expect(validateRangeRow(row('35', '36.0', '37.9', '40.0'))).toBeNull()
})

test.each([
  [row('', '60', '100', '150'), 'All four values are required.'],
  [row('40', 'abc', '100', '150'), 'All four values are required.'],
  [row('40', '100', '60', '150'), 'Values must go from low to high: critical min ≤ normal min ≤ normal max ≤ critical max.'],
  [row('70', '60', '100', '150'), 'Values must go from low to high: critical min ≤ normal min ≤ normal max ≤ critical max.'],
])('invalid row %o', (values, message) => {
  expect(validateRangeRow(values)).toBe(message)
})

test('turns form values into numbers for the API', () => {
  const form = rangesToForm(defaults)
  form.heart_rate.normal_max = '130'

  expect(formToPayload(form).heart_rate).toEqual(
    { critical_min: 40, normal_min: 60, normal_max: 130, critical_max: 150 })
})

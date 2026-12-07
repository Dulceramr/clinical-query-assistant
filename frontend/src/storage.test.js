import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { STORAGE_KEY, loadSavedRanges, saveRanges } from './storage'

const HR = { heart_rate: { critical_min: 40, normal_min: 60, normal_max: 130, critical_max: 150 } }

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

test('nothing saved means default ranges (null)', () => {
  expect(loadSavedRanges()).toBeNull()
})

test('saved ranges come back the same', () => {
  saveRanges(HR)
  expect(loadSavedRanges()).toEqual(HR)
})

test('saving null (reset) removes the saved ranges', () => {
  saveRanges(HR)
  saveRanges(null)

  expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  expect(loadSavedRanges()).toBeNull()
})

// Saved data can be old, edited by hand or broken: never trust it blindly.
test.each([
  ['not JSON', '{oops'],
  ['not an object', '[1, 2, 3]'],
  ['unknown vital sign', JSON.stringify({ blood_sugar: HR.heart_rate })],
  ['missing value', JSON.stringify({ heart_rate: { critical_min: 40, normal_min: 60, normal_max: 130 } })],
  ['text instead of number', JSON.stringify({ heart_rate: { ...HR.heart_rate, normal_max: '130' } })],
  ['values out of order', JSON.stringify({ heart_rate: { ...HR.heart_rate, normal_min: 140 } })],
  ['empty object', '{}'],
])('broken saved data (%s) is ignored and removed', (_, raw) => {
  localStorage.setItem(STORAGE_KEY, raw)

  expect(loadSavedRanges()).toBeNull()
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
})

test('works even when the browser blocks storage (e.g. private mode)', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })

  expect(() => saveRanges(HR)).not.toThrow()
  expect(loadSavedRanges()).toBeNull()
})

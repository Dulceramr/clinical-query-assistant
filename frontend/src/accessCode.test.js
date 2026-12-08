import { afterEach, beforeEach, expect, test } from 'vitest'
import { ACCESS_CODE_KEY, readAccessCode, saveAccessCode } from './accessCode'

beforeEach(() => localStorage.clear())
afterEach(() => window.history.replaceState(null, '', '/'))

test('there is no code by default', () => {
  expect(readAccessCode()).toBeNull()
})

test('reads the code from the link (?code=...) and remembers it', () => {
  window.history.replaceState(null, '', '/?code=acme-ana')

  expect(readAccessCode()).toBe('acme-ana')
  expect(localStorage.getItem(ACCESS_CODE_KEY)).toBe('acme-ana')
})

test('removes the code from the address bar, so it does not show in screenshots', () => {
  window.history.replaceState(null, '', '/?code=acme-ana&other=1#top')
  readAccessCode()
  expect(window.location.search).toBe('?other=1')
  expect(window.location.hash).toBe('#top')
})

test('uses the remembered code when the link has none', () => {
  saveAccessCode('interview-2026')
  expect(readAccessCode()).toBe('interview-2026')
})

test('ignores empty codes and trims spaces', () => {
  window.history.replaceState(null, '', '/?code=%20%20')
  expect(readAccessCode()).toBeNull()

  saveAccessCode('  acme-ana  ')
  expect(readAccessCode()).toBe('acme-ana')
})

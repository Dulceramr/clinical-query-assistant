import { beforeEach, expect, test } from 'vitest'
import { DEFAULT_SIGNATURE, SIGNATURE_KEY, formatSignature, loadSignature, saveSignature } from './signature'

beforeEach(() => localStorage.clear())

test('with nothing saved, the signature is a placeholder to fill in', () => {
  expect(loadSignature()).toEqual(DEFAULT_SIGNATURE)
  expect(formatSignature(loadSignature())).toBe('[Your name]\nClinical Research Associate')
})

test('shows only the lines that were filled in, in order', () => {
  const signature = { name: 'Dulce Ramírez', role: 'Clinical Research Associate', company: '', phone: '+52 55 0000 0000', email: '' }
  expect(formatSignature(signature)).toBe('Dulce Ramírez\nClinical Research Associate\n+52 55 0000 0000')
})

test('without a name, the name placeholder stays so the email is never unsigned', () => {
  expect(formatSignature({ ...DEFAULT_SIGNATURE, name: '  ', company: 'Acme CRO' }))
    .toBe('[Your name]\nClinical Research Associate\nAcme CRO')
})

test('is saved in this browser and survives a reload', () => {
  const signature = { name: 'Dulce', role: 'CRA', company: 'Acme CRO', phone: '', email: 'dulce@example.com' }
  saveSignature(signature)
  expect(JSON.parse(localStorage.getItem(SIGNATURE_KEY))).toEqual(signature)
  expect(loadSignature()).toEqual(signature)
})

test('broken or strange saved data falls back to the placeholder', () => {
  localStorage.setItem(SIGNATURE_KEY, '{not json')
  expect(loadSignature()).toEqual(DEFAULT_SIGNATURE)
  localStorage.setItem(SIGNATURE_KEY, JSON.stringify({ name: 42, role: ['x'], extra: 'ignored' }))
  expect(loadSignature()).toEqual(DEFAULT_SIGNATURE)
})

test('very long values are cut, so a pasted document cannot fill the email', () => {
  const signature = { ...DEFAULT_SIGNATURE, name: 'x'.repeat(500) }
  saveSignature(signature)
  expect(loadSignature().name).toHaveLength(100)
})

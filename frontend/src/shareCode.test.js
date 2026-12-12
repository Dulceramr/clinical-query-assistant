import { expect, test } from 'vitest'
import {
  CODE_ALPHABET, formatShareCode, makeShareCode, normalizeShareCode, openShare, readShareToken, sealShare, shareLink,
} from './shareCode'
import { buildGroupShare } from './backup'
import { SAMPLE_BOOK } from './contacts'

const fast = { iterations: 1000 } // the real default is much slower on purpose
const share = buildGroupShare(SAMPLE_BOOK, 'Site 001 team', { sharedBy: 'Dulce Ramírez' }, new Date('2026-12-12T10:00:00Z'))

test('a share code has 8 characters that are hard to confuse (no 0/O, 1/I/L)', () => {
  const code = makeShareCode()
  expect(code).toMatch(/^[A-Z2-9]{8}$/)
  expect(code).not.toMatch(/[01OIL]/)
  expect(CODE_ALPHABET).toHaveLength(31)
})

test('codes are random', () => {
  const codes = new Set(Array.from({ length: 50 }, () => makeShareCode()))
  expect(codes.size).toBe(50)
})

test('the code is shown in two halves and typed any way you like', () => {
  expect(formatShareCode('ABCD2345')).toBe('ABCD-2345')
  expect(normalizeShareCode(' abcd-2345 ')).toBe('ABCD2345')
  expect(normalizeShareCode('ab cd 23 45')).toBe('ABCD2345')
})

test('what is sealed with a code opens with the same code', async () => {
  const token = await sealShare(share, 'ABCD2345', fast)
  expect(token).toMatch(/^[A-Za-z0-9_-]+$/) // safe inside a link
  const opened = await openShare(token, 'abcd-2345')
  expect(opened.book.contacts.map((c) => c.name)).toEqual(['Ana López', 'Dr. Luis Ruiz'])
  expect(opened.sharedBy).toBe('Dulce Ramírez')
})

test('the names and emails cannot be read from the link', async () => {
  const token = await sealShare(share, 'ABCD2345', fast)
  const raw = atob(token.replaceAll('-', '+').replaceAll('_', '/'))
  expect(raw).not.toContain('Ana')
  expect(raw).not.toContain('site001')
})

test('the same data and code give a different link each time', async () => {
  expect(await sealShare(share, 'ABCD2345', fast)).not.toBe(await sealShare(share, 'ABCD2345', fast))
})

test('a wrong code opens nothing', async () => {
  const token = await sealShare(share, 'ABCD2345', fast)
  await expect(openShare(token, 'ABCD2346')).rejects.toThrow(/code/i)
})

test('a damaged link opens nothing', async () => {
  const token = await sealShare(share, 'ABCD2345', fast)
  const damaged = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA')
  await expect(openShare(damaged, 'ABCD2345')).rejects.toThrow()
  await expect(openShare('abc', 'ABCD2345')).rejects.toThrow()
})

test('by default the key takes many rounds to compute, so guessing codes is slow', async () => {
  const token = await sealShare(share, 'ABCD2345')
  const bytes = Uint8Array.from(atob(token.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  const rounds = new DataView(bytes.buffer).getUint32(1)
  expect(rounds).toBeGreaterThanOrEqual(600_000)
}, 20_000)

test('a link carries the sealed data after # so it is never sent to a server', () => {
  expect(shareLink('abc-_123', 'https://example.org/app/')).toBe('https://example.org/app/#share=abc-_123')
  expect(readShareToken('#share=abc-_123')).toBe('abc-_123')
  expect(readShareToken('#start')).toBeNull()
  expect(readShareToken('#share=<script>')).toBeNull()
  expect(readShareToken('#share=' + 'a'.repeat(5000))).toBeNull()
})

import { expect, test } from 'vitest'
import { backupFileName, buildBackup, mergeBooks, readBackup } from './backup'
import { EMPTY_BOOK, SAMPLE_BOOK } from './contacts'
import { DEFAULT_SIGNATURE } from './signature'

const now = new Date('2026-12-12T10:00:00Z')
const signature = { ...DEFAULT_SIGNATURE, name: 'Dulce Ramírez', company: 'Demo CRO' }

test('a backup has the contacts, the groups and the signature, marked as ours', () => {
  const backup = buildBackup(SAMPLE_BOOK, signature, now)
  expect(backup.app).toBe('clinical-query-assistant')
  expect(backup.version).toBe(1)
  expect(backup.exportedAt).toBe('2026-12-12T10:00:00.000Z')
  expect(backup.contacts).toEqual(SAMPLE_BOOK.contacts)
  expect(backup.groups).toEqual(SAMPLE_BOOK.groups)
  expect(backup.signature).toEqual(signature)
})

test('the file name carries the date', () => {
  expect(backupFileName(now)).toBe('clinical-query-assistant-contacts-2026-12-12.json')
})

test('reads back what it wrote', () => {
  const text = JSON.stringify(buildBackup(SAMPLE_BOOK, signature, now))
  expect(readBackup(text)).toEqual({ book: SAMPLE_BOOK, signature })
})

test('a backup without a signature still reads, with no signature', () => {
  const text = JSON.stringify(buildBackup(SAMPLE_BOOK, undefined, now))
  expect(readBackup(text)).toEqual({ book: SAMPLE_BOOK, signature: null })
})

test('rejects files that are not one of our backups', () => {
  expect(readBackup('not json')).toBeNull()
  expect(readBackup('[]')).toBeNull()
  expect(readBackup(JSON.stringify({ contacts: [], groups: [] }))).toBeNull() // no app mark
  expect(readBackup(JSON.stringify({ app: 'other-app', version: 1, contacts: [], groups: [] }))).toBeNull()
  expect(readBackup(JSON.stringify({ app: 'clinical-query-assistant', version: 99, contacts: [], groups: [] }))).toBeNull()
  expect(readBackup(JSON.stringify({ app: 'clinical-query-assistant', version: 1, contacts: 'x', groups: [] }))).toBeNull()
})

test('cleans what it reads: invalid emails and avatars are dropped, long text is cut', () => {
  const text = JSON.stringify({
    app: 'clinical-query-assistant',
    version: 1,
    contacts: [
      { name: 'x'.repeat(300), email: 'ok@site.example.org', role: 'Hacker', avatar: '<script>' },
      { name: 'Bad', email: 'not-an-email', role: 'Other', avatar: null },
    ],
    groups: [{ name: 'Team', emails: ['ok@site.example.org', 'nope'] }],
    signature: { name: 'y'.repeat(300) },
  })
  const { book, signature: read } = readBackup(text)
  expect(book.contacts).toEqual([{ name: 'x'.repeat(100), email: 'ok@site.example.org', role: 'Other', avatar: null }])
  expect(book.groups).toEqual([{ name: 'Team', emails: ['ok@site.example.org'] }])
  expect(read.name).toHaveLength(100)
})

test('merging keeps what you have and adds what is new, without repeats', () => {
  const mine = {
    contacts: [{ name: 'Ana', email: 'ANA.LOPEZ@site001.example.org', role: 'Site coordinator', avatar: null }],
    groups: [{ name: 'Site 001 team', emails: ['ANA.LOPEZ@site001.example.org'] }],
  }
  const merged = mergeBooks(mine, SAMPLE_BOOK)
  expect(merged.contacts.map((c) => c.email)).toEqual([
    'ANA.LOPEZ@site001.example.org', // kept as you had it
    'luis.ruiz@site001.example.org',
    'sofia.mena@sponsor.example.org',
  ])
  expect(merged.groups).toEqual([
    { name: 'Site 001 team', emails: ['ANA.LOPEZ@site001.example.org', 'luis.ruiz@site001.example.org'] },
  ])
})

test('merging into an empty book gives the backup', () => {
  expect(mergeBooks(EMPTY_BOOK, SAMPLE_BOOK)).toEqual(SAMPLE_BOOK)
})

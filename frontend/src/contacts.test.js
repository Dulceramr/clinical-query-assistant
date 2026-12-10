import { beforeEach, describe, expect, test } from 'vitest'
import {
  CONTACTS_KEY, EMPTY_BOOK, SAMPLE_BOOK, addContacts, addGroup, formatRecipients, isEmail,
  loadBook, mergeRecipients, parseRecipients, removeContact, removeGroup, saveBook, updateContact,
} from './contacts'

beforeEach(() => localStorage.clear())

describe('parseRecipients: the "To" line copied from Gmail or Outlook', () => {
  test('reads names and emails separated by semicolons or commas', () => {
    expect(parseRecipients('Ana López <ana@site001.example>; Dr. Ruiz <ruiz@site001.example>, pi@site001.example'))
      .toEqual([
        { name: 'Ana López', email: 'ana@site001.example' },
        { name: 'Dr. Ruiz', email: 'ruiz@site001.example' },
        { name: '', email: 'pi@site001.example' },
      ])
  })

  test('understands quoted names with commas, as Outlook writes them', () => {
    expect(parseRecipients('"Ruiz, Ana" <ana@site001.example>; "Pérez, Luis" <luis@site001.example>'))
      .toEqual([
        { name: 'Ruiz, Ana', email: 'ana@site001.example' },
        { name: 'Pérez, Luis', email: 'luis@site001.example' },
      ])
  })

  test('reads one per line too, and skips repeated and invalid addresses', () => {
    expect(parseRecipients('ana@site001.example\nANA@site001.example\nnot an email\nluis@site001.example'))
      .toEqual([
        { name: '', email: 'ana@site001.example' },
        { name: '', email: 'luis@site001.example' },
      ])
  })
})

describe('formatRecipients: ready to paste into the To field', () => {
  test('writes "Name <email>" and quotes names with commas', () => {
    expect(formatRecipients([
      { name: 'Ana López', email: 'ana@site001.example' },
      { name: 'Ruiz, Luis', email: 'luis@site001.example' },
      { name: '', email: 'pi@site001.example' },
    ])).toBe('Ana López <ana@site001.example>, "Ruiz, Luis" <luis@site001.example>, pi@site001.example')
  })

  test('mergeRecipients adds to what is already typed without repeating anyone', () => {
    expect(mergeRecipients('Ana López <ana@site001.example>', [
      { name: 'Ana', email: 'ANA@site001.example' },
      { name: 'Luis', email: 'luis@site001.example' },
    ])).toBe('Ana López <ana@site001.example>, Luis <luis@site001.example>')
  })
})

test('isEmail accepts normal addresses only', () => {
  expect(isEmail('ana@site001.example')).toBe(true)
  expect(isEmail('ana@site001')).toBe(false)
  expect(isEmail('ana site@x.org')).toBe(false)
})

describe('the address book', () => {
  test('adds contacts once per email and keeps their role', () => {
    let book = addContacts(EMPTY_BOOK, [{ name: 'Ana', email: 'ana@site001.example', role: 'Site coordinator' }])
    book = addContacts(book, [{ name: 'Ana L.', email: 'ANA@site001.example' }, { name: '', email: 'luis@site001.example' }])
    expect(book.contacts.map((c) => [c.name, c.email, c.role])).toEqual([
      ['Ana', 'ana@site001.example', 'Site coordinator'],
      ['', 'luis@site001.example', 'Other'],
    ])
  })

  test('a group keeps its members by email; removing a contact takes it out of the groups', () => {
    let book = addContacts(EMPTY_BOOK, parseRecipients('ana@site001.example; luis@site001.example'))
    book = addGroup(book, 'Site 001 team', ['ana@site001.example', 'luis@site001.example'])
    expect(book.groups).toEqual([{ name: 'Site 001 team', emails: ['ana@site001.example', 'luis@site001.example'] }])

    book = removeContact(book, 'luis@site001.example')
    expect(book.groups[0].emails).toEqual(['ana@site001.example'])
    book = removeGroup(book, 'Site 001 team')
    expect(book.groups).toEqual([])
  })

  test('adding a group with an existing name replaces it', () => {
    let book = addGroup(EMPTY_BOOK, 'Team', ['a@x.example'])
    book = addGroup(book, 'Team', ['b@x.example'])
    expect(book.groups).toEqual([{ name: 'Team', emails: ['b@x.example'] }])
  })

  test('is saved in this browser and broken data falls back to an empty book', () => {
    const book = addContacts(EMPTY_BOOK, [{ name: 'Ana', email: 'ana@site001.example' }])
    saveBook(book)
    expect(loadBook()).toEqual(book)

    localStorage.setItem(CONTACTS_KEY, '{broken')
    expect(loadBook()).toEqual(EMPTY_BOOK)
    localStorage.setItem(CONTACTS_KEY, JSON.stringify({ contacts: [{ name: 1, email: 'x' }], groups: 'no' }))
    expect(loadBook()).toEqual(EMPTY_BOOK)
  })

  test('saved contacts with invalid emails are dropped when loading', () => {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify({
      contacts: [{ name: 'Ok', email: 'ok@x.example', role: 'Other' }, { name: 'Bad', email: 'nope', role: 'Other' }],
      groups: [],
    }))
    expect(loadBook().contacts.map((c) => c.email)).toEqual(['ok@x.example'])
  })

  test('the sample book is fictional: example.org addresses only', () => {
    expect(SAMPLE_BOOK.contacts.length).toBeGreaterThan(0)
    SAMPLE_BOOK.contacts.forEach((c) => expect(c.email).toMatch(/@[\w.-]*example\.org$/))
  })
})

describe('avatars', () => {
  test('a new contact has the generic avatar unless a face was chosen', () => {
    const book = addContacts(EMPTY_BOOK, [
      { name: 'Ana', email: 'ana@x.example.org' },
      { name: 'Luis', email: 'luis@x.example.org', avatar: 'face-30' },
    ])
    expect(book.contacts.map((c) => c.avatar)).toEqual([null, 'face-30'])
  })

  test('the face of a contact can be changed or set back to generic', () => {
    let book = addContacts(EMPTY_BOOK, [{ name: 'Ana', email: 'ana@x.example.org' }])
    book = updateContact(book, 'ANA@x.example.org', { avatar: 'face-26' })
    expect(book.contacts[0].avatar).toBe('face-26')
    book = updateContact(book, 'ana@x.example.org', { avatar: null })
    expect(book.contacts[0].avatar).toBeNull()
  })

  test('strange saved avatars become generic when loading', () => {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify({
      contacts: [{ name: 'A', email: 'a@x.example.org', role: 'Other', avatar: '<script>' }],
      groups: [],
    }))
    expect(loadBook().contacts[0].avatar).toBeNull()
  })

  test('the example contacts come with faces', () => {
    SAMPLE_BOOK.contacts.forEach((c) => expect(c.avatar).toMatch(/^face-\d+$/))
  })
})

describe('editing a contact', () => {
  test('changes name, role and email; groups follow the new email', () => {
    let book = addContacts(EMPTY_BOOK, [{ name: 'Ana', email: 'ana@x.example.org', role: 'Other' }])
    book = addGroup(book, 'Team', ['ana@x.example.org'])
    book = updateContact(book, 'ana@x.example.org', { name: 'Ana López', role: 'Site coordinator', email: 'ana.lopez@x.example.org' })
    expect(book.contacts).toEqual([{ name: 'Ana López', email: 'ana.lopez@x.example.org', role: 'Site coordinator', avatar: null }])
    expect(book.groups[0].emails).toEqual(['ana.lopez@x.example.org'])
  })

  test('an invalid new email or unknown role is ignored', () => {
    let book = addContacts(EMPTY_BOOK, [{ name: 'Ana', email: 'ana@x.example.org', role: 'Other' }])
    book = updateContact(book, 'ana@x.example.org', { email: 'nope', role: 'Boss' })
    expect(book.contacts[0]).toMatchObject({ email: 'ana@x.example.org', role: 'Other' })
  })
})

// The CRA's address book: contacts and groups, saved in this browser only.
// Real names and emails never go to the server or to the AI.
export const CONTACTS_KEY = 'clinical-query-assistant.contacts.v1'
export const ROLES = ['Site coordinator', 'Principal investigator', 'Medical monitor', 'Other']
export const EMPTY_BOOK = { contacts: [], groups: [] }
const MAX_TEXT = 100
const MAX_CONTACTS = 200

// Fictional people for the online demo (example.org is reserved for examples).
export const SAMPLE_BOOK = {
  contacts: [
    { name: 'Ana López', email: 'ana.lopez@site001.example.org', role: 'Site coordinator', avatar: 'face-26' },
    { name: 'Dr. Luis Ruiz', email: 'luis.ruiz@site001.example.org', role: 'Principal investigator', avatar: 'face-30' },
    { name: 'Dr. Sofía Mena', email: 'sofia.mena@sponsor.example.org', role: 'Medical monitor', avatar: 'face-27' },
  ],
  groups: [
    { name: 'Site 001 team', emails: ['ana.lopez@site001.example.org', 'luis.ruiz@site001.example.org'] },
  ],
}

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/
export const isEmail = (text) => EMAIL.test(text)
const key = (email) => email.trim().toLowerCase()
// A chosen face ("face-12"), or null for the generic avatar.
const cleanAvatar = (avatar) => (typeof avatar === 'string' && /^face-\d{1,3}$/.test(avatar) ? avatar : null)

/** Splits on ; , and new lines, but not inside "quoted names" or <addresses>. */
function splitRecipients(text) {
  const parts = []
  let current = ''
  let quoted = false
  let angled = false
  for (const char of text) {
    if (char === '"') quoted = !quoted
    else if (char === '<' && !quoted) angled = true
    else if (char === '>' && !quoted) angled = false
    if (!quoted && !angled && /[;,\n\r]/.test(char)) {
      parts.push(current)
      current = ''
    } else {
      current += char
    }
  }
  parts.push(current)
  return parts.map((p) => p.trim()).filter(Boolean)
}

/** "Ana <ana@x.org>; luis@x.org" -> [{ name, email }], without repeats or invalid addresses. */
export function parseRecipients(text) {
  const seen = new Set()
  const recipients = []
  for (const part of splitRecipients(String(text))) {
    const match = part.match(/^(.*?)<([^>]+)>$/)
    const email = (match ? match[2] : part).trim()
    const name = match ? match[1].trim().replace(/^"(.*)"$/, '$1').trim() : ''
    if (!isEmail(email) || seen.has(key(email))) continue
    seen.add(key(email))
    recipients.push({ name: name.slice(0, MAX_TEXT), email })
  }
  return recipients
}

function formatOne({ name, email }) {
  if (!name) return email
  return /[,;"<>@]/.test(name) ? `"${name.replaceAll('"', '')}" <${email}>` : `${name} <${email}>`
}

export function formatRecipients(recipients) {
  return recipients.map(formatOne).join(', ')
}

/** Adds recipients to an already typed To/Cc line, without repeating anyone. */
export function mergeRecipients(text, recipients) {
  const current = parseRecipients(text)
  const seen = new Set(current.map((r) => key(r.email)))
  return formatRecipients([...current, ...recipients.filter((r) => !seen.has(key(r.email)))])
}

export function addContacts(book, people) {
  const seen = new Set(book.contacts.map((c) => key(c.email)))
  const added = []
  for (const person of people) {
    if (!isEmail(person.email) || seen.has(key(person.email))) continue
    seen.add(key(person.email))
    added.push({
      name: (person.name ?? '').trim().slice(0, MAX_TEXT),
      email: person.email.trim(),
      role: ROLES.includes(person.role) ? person.role : 'Other',
      avatar: cleanAvatar(person.avatar),
    })
  }
  return { ...book, contacts: [...book.contacts, ...added].slice(0, MAX_CONTACTS) }
}

/** Edits a contact. Invalid values are ignored; groups follow a new email. */
export function updateContact(book, email, changes) {
  const old = book.contacts.find((c) => key(c.email) === key(email))
  if (!old) return book
  const next = { ...old }
  if (typeof changes.name === 'string') next.name = changes.name.trim().slice(0, MAX_TEXT)
  if (ROLES.includes(changes.role)) next.role = changes.role
  if ('avatar' in changes) next.avatar = cleanAvatar(changes.avatar)
  const newEmail = typeof changes.email === 'string' ? changes.email.trim() : ''
  if (isEmail(newEmail)) next.email = newEmail
  const moved = (e) => (key(e) === key(old.email) ? next.email : e)
  return {
    contacts: book.contacts.map((c) => (c === old ? next : c)),
    groups: book.groups.map((g) => ({ ...g, emails: g.emails.map(moved) })),
  }
}

export function removeContact(book, email) {
  return {
    contacts: book.contacts.filter((c) => key(c.email) !== key(email)),
    groups: book.groups.map((g) => ({ ...g, emails: g.emails.filter((e) => key(e) !== key(email)) })),
  }
}

export function addGroup(book, name, emails) {
  const groupName = name.trim().slice(0, MAX_TEXT)
  const others = book.groups.filter((g) => g.name !== groupName)
  return { ...book, groups: [...others, { name: groupName, emails: [...new Set(emails)] }] }
}

export function removeGroup(book, name) {
  return { ...book, groups: book.groups.filter((g) => g.name !== name) }
}

/** The contacts of a group, in the group's order. */
export function groupMembers(book, group) {
  return group.emails
    .map((email) => book.contacts.find((c) => key(c.email) === key(email)))
    .filter(Boolean)
}

/** Checks and tidies a saved or imported book. Returns null if it is not a book. */
export function cleanBook(data) {
  if (typeof data !== 'object' || data === null) return null
  if (!Array.isArray(data.contacts) || !Array.isArray(data.groups)) return null
  const valid = data.contacts.filter((c) => typeof c?.name === 'string' && typeof c?.email === 'string')
  if (valid.length !== data.contacts.length) return null
  const book = addContacts(EMPTY_BOOK, valid)
  const groups = data.groups
    .filter((g) => typeof g?.name === 'string' && Array.isArray(g.emails))
    .map((g) => ({ name: g.name.slice(0, MAX_TEXT), emails: g.emails.filter((e) => typeof e === 'string' && isEmail(e)) }))
  return { ...book, groups }
}

export function loadBook() {
  try {
    return cleanBook(JSON.parse(localStorage.getItem(CONTACTS_KEY))) ?? EMPTY_BOOK
  } catch {
    return EMPTY_BOOK
  }
}

export function saveBook(book) {
  try {
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(book))
  } catch {
    // Storage blocked: contacts work until the page is closed.
  }
}

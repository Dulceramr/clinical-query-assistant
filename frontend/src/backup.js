// Moves contacts, groups and the signature to another device as a file.
// No server: the file goes wherever the person sends it (AirDrop, email, a USB stick).
import { addContacts, cleanBook, groupMembers } from './contacts'
import { cleanSignature } from './signature'

const APP = 'clinical-query-assistant'
const VERSION = 1

export function buildBackup(book, signature, now = new Date()) {
  return {
    app: APP,
    version: VERSION,
    exportedAt: now.toISOString(),
    contacts: book.contacts,
    groups: book.groups,
    ...(signature ? { signature } : {}),
  }
}

export function backupFileName(now = new Date()) {
  return `${APP}-contacts-${now.toISOString().slice(0, 10)}.json`
}

/** One group for a teammate: its people only, never your signature. */
export function buildGroupShare(book, groupName, { sharedBy } = {}, now = new Date()) {
  const group = book.groups.find((g) => g.name === groupName)
  const name = typeof sharedBy === 'string' ? sharedBy.trim() : ''
  return {
    app: APP,
    version: VERSION,
    exportedAt: now.toISOString(),
    ...(name ? { sharedBy: name } : {}),
    contacts: group ? groupMembers(book, group) : [],
    groups: group ? [group] : [],
  }
}

export function groupFileName(groupName, now = new Date()) {
  const slug = groupName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${APP}-group-${slug ? `${slug}-` : ''}${now.toISOString().slice(0, 10)}.json`
}

/** The book and signature inside a backup file, or null if it is not one of ours. */
export function readBackup(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (data?.app !== APP || data.version !== VERSION) return null
  const book = cleanBook(data)
  if (!book) return null
  const sharedBy = typeof data.sharedBy === 'string' && data.sharedBy.trim() ? data.sharedBy.trim().slice(0, 100) : null
  return { book, signature: data.signature ? cleanSignature(data.signature) : null, sharedBy }
}

/** Adds an imported book to yours: nobody is repeated and your own entries win. */
export function mergeBooks(mine, incoming) {
  const withContacts = addContacts(mine, incoming.contacts)
  const groups = [...withContacts.groups]
  for (const group of incoming.groups) {
    const index = groups.findIndex((g) => g.name === group.name)
    if (index === -1) {
      groups.push(group)
      continue
    }
    const have = new Set(groups[index].emails.map((e) => e.toLowerCase()))
    const extra = group.emails.filter((e) => !have.has(e.toLowerCase()))
    groups[index] = { ...groups[index], emails: [...groups[index].emails, ...extra] }
  }
  return { ...withContacts, groups }
}

import { useState } from 'react'
import {
  ROLES, SAMPLE_BOOK, addContacts, addGroup, groupMembers, isEmail, parseRecipients,
  removeContact, removeGroup, updateContact,
} from '../contacts'
import { backupFileName, buildBackup, buildGroupShare, groupFileName, mergeBooks, readBackup } from '../backup'
import Avatar, { FacesCrowd } from './Avatar'
import AvatarPicker from './AvatarPicker'
import QrShare from './QrShare'

const input = 'mt-1 block w-full rounded-lg bg-white px-3 py-1.5 text-sm font-normal ring-1 ring-ink/20 focus:outline-none focus:ring-2 focus:ring-matcha-700'
const MAX_BACKUP_BYTES = 1_000_000
const smallButton = 'rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50'

/** Contacts and groups for the To and Cc fields. Saved in this browser only. */
export default function ContactsManager({ book, onChange, signature, onSignatureChange }) {
  const [person, setPerson] = useState({ name: '', email: '', role: 'Site coordinator', avatar: null })
  const [editing, setEditing] = useState(null) // email of the contact being edited
  const [pasted, setPasted] = useState('')
  const [groupName, setGroupName] = useState('')
  const [message, setMessage] = useState(null) // { kind: 'status' | 'alert', text }
  const [qrGroup, setQrGroup] = useState(null) // name of the group shown as a QR code

  function addOne(event) {
    event.preventDefault()
    if (!isEmail(person.email.trim())) {
      setMessage({ kind: 'alert', text: 'Please enter a valid email, like name@site.org.' })
      return
    }
    onChange(addContacts(book, [person]))
    setPerson({ ...person, name: '', email: '', avatar: null })
    setMessage({ kind: 'status', text: `${person.name.trim() || person.email.trim()} added.` })
  }

  function importLine(event) {
    event.preventDefault()
    const people = parseRecipients(pasted)
    if (people.length === 0) {
      setMessage({ kind: 'alert', text: 'No email addresses found. Paste the To or Cc line of an email.' })
      return
    }
    let next = addContacts(book, people)
    const name = groupName.trim()
    if (name) next = addGroup(next, name, people.map((p) => p.email))
    onChange(next)
    setPasted('')
    setGroupName('')
    const count = `${people.length} contact${people.length === 1 ? '' : 's'} added`
    setMessage({ kind: 'status', text: name ? `${count} to the group “${name}”.` : `${count}.` })
  }

  /** Opens the system share menu (AirDrop, Mail…) or, where there is none, downloads the file. */
  async function sendFile(data, fileName, title) {
    const file = new File([JSON.stringify(data, null, 2)], fileName, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title })
      } catch (error) {
        if (error?.name !== 'AbortError') {
          setMessage({ kind: 'alert', text: 'Could not open the share menu. Try again, or use another browser.' })
        }
      }
      return
    }
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
    URL.revokeObjectURL(url)
    setMessage({ kind: 'status', text: `File downloaded (${file.name}). Send it to the other device and import it there.` })
  }

  function sendToDevice() {
    const now = new Date()
    sendFile(buildBackup(book, signature, now), backupFileName(now), 'Clinical Query Assistant contacts')
  }

  function shareGroup(name) {
    const now = new Date()
    sendFile(buildGroupShare(book, name, { sharedBy: signature?.name }, now), groupFileName(name, now), `${name} contacts`)
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    event.target.value = '' // so the same file can be chosen again
    if (!file) return
    if (file.size > MAX_BACKUP_BYTES) {
      setMessage({ kind: 'alert', text: 'That file is too big to be a contacts backup.' })
      return
    }
    const backup = readBackup(await file.text())
    if (!backup) {
      setMessage({ kind: 'alert', text: 'That file is not a contacts backup from this app.' })
      return
    }
    const merged = mergeBooks(book, backup.book)
    onChange(merged)
    const added = merged.contacts.length - book.contacts.length
    const groups = backup.book.groups.length
    const from = backup.sharedBy ? `, shared by ${backup.sharedBy}` : ''
    let text = `${added} new contact${added === 1 ? '' : 's'} and ${groups} group${groups === 1 ? '' : 's'} imported${from}.`
    if (backup.signature && onSignatureChange && !signature?.name?.trim()) {
      onSignatureChange(backup.signature)
      text += ' Your signature too.'
    }
    setMessage({ kind: 'status', text })
  }

  return (
    <fieldset id="contacts-manager" className="mt-4 min-w-0 rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
      <legend className="sr-only">Contacts</legend>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft">
          People you email often, to pick them in To and Cc. Saved in this browser only: they never go
          to the server or to the AI.
        </p>
        <FacesCrowd />
      </div>

      {message && (
        <p role={message.kind} className={`mt-3 rounded-lg px-3 py-2 text-sm ${message.kind === 'alert'
          ? 'bg-chili-50 text-chili-700' : 'bg-matcha-50 text-matcha-800'}`}>
          {message.text}
        </p>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
        <form aria-label="Add a contact" onSubmit={addOne} className="rounded-xl bg-white p-4 ring-1 ring-ink/10">
          <h3 className="font-display text-lg font-bold text-ink">Add a contact</h3>
          <div className="mt-3">
            <AvatarPicker value={person.avatar} onChange={(avatar) => setPerson({ ...person, avatar })} />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-semibold text-ink">Name
              <input className={input} value={person.name} maxLength={100} autoComplete="off"
                onChange={(e) => setPerson({ ...person, name: e.target.value })} />
            </label>
            <label className="text-sm font-semibold text-ink">Email
              <input className={input} value={person.email} maxLength={254} autoComplete="off"
                onChange={(e) => setPerson({ ...person, email: e.target.value })} />
            </label>
            <label className="text-sm font-semibold text-ink">Role
              <select className={input} value={person.role} onChange={(e) => setPerson({ ...person, role: e.target.value })}>
                {ROLES.map((role) => <option key={role}>{role}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <button type="submit" className="rounded-full bg-matcha-700 px-4 py-2 text-sm font-semibold text-butter hover:bg-matcha-800">
                Add contact
              </button>
            </div>
          </div>
        </form>

        <form aria-label="Paste recipients" onSubmit={importLine} className="rounded-xl bg-white p-4 ring-1 ring-ink/10">
          <h3 className="font-display text-lg font-bold text-ink">Paste recipients</h3>
          <p className="text-xs text-ink-soft">Copy the To or Cc line of an old email and paste it here.</p>
          <label className="mt-2 block text-sm font-semibold text-ink">Recipients line
            <textarea className={input} rows={2} value={pasted} maxLength={5000}
              placeholder="Ana López <ana@site.org>; Dr. Ruiz <ruiz@site.org>"
              onChange={(e) => setPasted(e.target.value)} />
          </label>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm font-semibold text-ink">Group name (optional)
              <input className={input} value={groupName} maxLength={100} placeholder="Site 001 team" autoComplete="off"
                onChange={(e) => setGroupName(e.target.value)} />
            </label>
            <button type="submit" className="rounded-full bg-matcha-700 px-4 py-2 text-sm font-semibold text-butter hover:bg-matcha-800">
              Import
            </button>
          </div>
        </form>
      </div>

      {book.contacts.length === 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink-soft">
          No contacts yet.
          <button type="button" className={smallButton} onClick={() => onChange(SAMPLE_BOOK)}>
            Add example contacts
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div className="min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Contacts</h3>
            <ul aria-label="Contacts" className="mt-2 divide-y divide-ink/10 rounded-xl bg-white ring-1 ring-ink/10">
              {book.contacts.map((c) => (
                <li key={c.email} className="px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <Avatar seed={c.avatar} />
                  <span className="min-w-[9rem] flex-1">
                    <span className="font-semibold text-ink">{c.name || c.email}</span>
                    {c.name && <span className="block truncate font-mono text-xs text-ink-soft">{c.email}</span>}
                    <span className="block text-xs text-ink-soft">{c.role}</span>
                  </span>
                  <span className="ml-auto flex gap-2">
                  <button type="button" className={smallButton} aria-label={`Edit contact ${c.name || c.email}`}
                    aria-expanded={editing === c.email}
                    onClick={() => setEditing(editing === c.email ? null : c.email)}>
                    Edit
                  </button>
                  <button type="button" className={smallButton} aria-label={`Remove contact ${c.name || c.email}`}
                    onClick={() => onChange(removeContact(book, c.email))}>
                    Remove
                  </button>
                  </span>
                  </div>
                  {editing === c.email && (
                    <EditContact
                      contact={c}
                      taken={(email) => book.contacts.some((o) => o !== c && o.email.toLowerCase() === email.toLowerCase())}
                      onCancel={() => setEditing(null)}
                      onSave={(changes) => { onChange(updateContact(book, c.email, changes)); setEditing(null) }}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
          {book.groups.length > 0 && (
            <div className="min-w-0">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Groups</h3>
              <ul aria-label="Groups" className="mt-2 divide-y divide-ink/10 rounded-xl bg-white ring-1 ring-ink/10">
                {book.groups.map((g) => (
                  <li key={g.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 text-sm">
                    <span className="flex shrink-0 -space-x-3">
                      {groupMembers(book, g).slice(0, 4).map((c) => <Avatar key={c.email} seed={c.avatar} />)}
                    </span>
                    <span className="min-w-[9rem] flex-1">
                      <span className="font-semibold text-ink">{g.name}</span>
                      <span className="block text-xs text-ink-soft">
                        {groupMembers(book, g).map((c) => c.name || c.email).join(' · ') || 'No members'}
                      </span>
                    </span>
                    <span className="ml-auto flex shrink-0 gap-2">
                      <button type="button" className={smallButton} aria-label={`Share group ${g.name}`}
                        onClick={() => shareGroup(g.name)}>
                        Share
                      </button>
                      <button type="button" className={smallButton} aria-label={`QR code for group ${g.name}`}
                        aria-expanded={qrGroup === g.name}
                        onClick={() => setQrGroup(qrGroup === g.name ? null : g.name)}>
                        QR
                      </button>
                      <button type="button" className={smallButton} aria-label={`Remove group ${g.name}`}
                        onClick={() => onChange(removeGroup(book, g.name))}>
                        Remove
                      </button>
                    </span>
                    {qrGroup === g.name && (
                      <div className="basis-full">
                        <QrShare book={book} groupName={g.name} sharedBy={signature?.name} onClose={() => setQrGroup(null)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-white p-4 ring-1 ring-ink/10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-display text-lg font-bold text-ink">Move to another device</h3>
          <p className="text-xs text-ink-soft">
            Send your contacts, groups and signature as a file (AirDrop, email…), then import it on your
            phone or other computer. To give one group to a teammate, use Share next to the group. Files never go through our server.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={sendToDevice} disabled={book.contacts.length === 0}
            className="rounded-full bg-matcha-700 px-4 py-2 text-sm font-semibold text-butter hover:bg-matcha-800 disabled:cursor-not-allowed disabled:opacity-50">
            Send to another device
          </button>
          <label className="cursor-pointer rounded-full bg-white px-4 py-2 text-sm font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50 focus-within:ring-2 focus-within:ring-matcha-700">
            Import from a file
            <input type="file" accept=".json,application/json" className="sr-only" onChange={importFile} />
          </label>
        </div>
      </div>
    </fieldset>
  )
}

function EditContact({ contact, taken, onCancel, onSave }) {
  const [values, setValues] = useState({ name: contact.name, email: contact.email, role: contact.role, avatar: contact.avatar })
  const [error, setError] = useState(null)
  const set = (field) => (e) => setValues({ ...values, [field]: e.target.value })

  function save(event) {
    event.preventDefault()
    const email = values.email.trim()
    if (!isEmail(email)) return setError('Please enter a valid email, like name@site.org.')
    if (taken(email)) return setError('Another contact already has that email.')
    onSave({ ...values, email })
  }

  return (
    <form aria-label={`Edit ${contact.name || contact.email}`} onSubmit={save}
      className="mt-3 space-y-3 rounded-xl bg-paper p-3 ring-1 ring-ink/10">
      {error && <p role="alert" className="rounded-lg bg-chili-50 px-3 py-2 text-sm text-chili-700">{error}</p>}
      <AvatarPicker value={values.avatar} onChange={(avatar) => setValues({ ...values, avatar })} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold text-ink">Name
          <input className={input} value={values.name} maxLength={100} autoComplete="off" onChange={set('name')} />
        </label>
        <label className="text-sm font-semibold text-ink">Email
          <input className={input} value={values.email} maxLength={254} autoComplete="off" onChange={set('email')} />
        </label>
        <label className="text-sm font-semibold text-ink">Role
          <select className={input} value={values.role} onChange={set('role')}>
            {ROLES.map((role) => <option key={role}>{role}</option>)}
          </select>
        </label>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="rounded-full bg-matcha-700 px-4 py-1.5 text-sm font-semibold text-butter hover:bg-matcha-800">Save</button>
        <button type="button" onClick={onCancel} className={smallButton}>Cancel</button>
      </div>
    </form>
  )
}

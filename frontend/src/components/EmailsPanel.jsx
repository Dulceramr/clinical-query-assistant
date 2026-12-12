import { useState } from 'react'
import { buildEscalationEmail, buildFollowUpEmail } from '../emails'
import { formatSignature, loadSignature, saveSignature } from '../signature'
import { formatRecipients, groupMembers, loadBook, parseRecipients, saveBook } from '../contacts'
import Avatar from './Avatar'
import ContactsManager from './ContactsManager'

const SIGNATURE_LABELS = { name: 'Name', role: 'Role', company: 'Company', phone: 'Phone', email: 'Email' }

/**
 * Emails a CRA sends after the data review, in a simulated "new message" window.
 * Every part has its own copy button, to paste into any email app.
 * Built from the validation results with templates: no AI, no cost.
 */
export default function EmailsPanel({ patients, vitalRanges = [], today = new Date() }) {
  const [open, setOpen] = useState(null)         // 'follow-up' | 'escalation' | null
  const [drafts, setDrafts] = useState({})       // edits per email: { to, cc, subject?, body? }
  const [signature, setSignature] = useState(loadSignature)
  const [signatureOpen, setSignatureOpen] = useState(false)
  const [book, setBook] = useState(loadBook)
  const [contactsOpen, setContactsOpen] = useState(false)

  const signatureText = formatSignature(signature)
  const followUp = buildFollowUpEmail(patients, { today, signature: signatureText })
  const escalation = buildEscalationEmail(patients, { today, vitalRanges, signature: signatureText })
  if (!followUp && !escalation) return null

  const emails = [
    followUp && { id: 'follow-up', icon: '📧', title: 'Site follow-up email', to: 'To the site coordinator', template: followUp },
    escalation && { id: 'escalation', icon: '🚨', title: 'Escalation to the medical monitor', to: 'Critical values, possible safety issue', template: escalation },
  ].filter(Boolean)
  const current = emails.find((e) => e.id === open)

  function updateSignature(field, value) {
    const next = { ...signature, [field]: value }
    setSignature(next)
    saveSignature(next)
  }

  function replaceSignature(next) {
    setSignature(next)
    saveSignature(next)
  }

  function updateBook(next) {
    setBook(next)
    saveBook(next)
  }

  function updateDraft(id, changes) {
    setDrafts((all) => ({ ...all, [id]: { ...all[id], ...changes } }))
  }

  return (
    <section aria-labelledby="emails-heading" className="rounded-2xl bg-white p-5 ring-1 ring-ink/10 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="emails-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
            Emails ready to copy
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">
            Built from the validation results with templates, not AI. Edit anything, then copy each
            part into your email. Use subject IDs only, never personal data.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setContactsOpen((o) => !o)}
          aria-expanded={contactsOpen}
          aria-controls="contacts-manager"
          className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
        >
          <span aria-hidden="true">👥</span> Contacts
        </button>
        <button
          type="button"
          onClick={() => setSignatureOpen((o) => !o)}
          aria-expanded={signatureOpen}
          aria-controls="signature-form"
          className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
        >
          <span aria-hidden="true">✍️</span> Your signature
        </button>
        </div>
      </div>

      {signatureOpen && (
        <fieldset id="signature-form" className="mt-4 min-w-0 rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
          <legend className="sr-only">Your signature</legend>
          <p className="text-sm text-ink-soft">
            Who sends the email. It goes under “Kind regards,” and is saved in this browser only.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(SIGNATURE_LABELS).map(([field, label]) => (
              <label key={field} className="text-sm font-semibold text-ink">
                {label}
                <input
                  value={signature[field]}
                  onChange={(event) => updateSignature(field, event.target.value)}
                  maxLength={100}
                  autoComplete="off"
                  className="mt-1 block w-full rounded-lg bg-white px-3 py-1.5 font-normal ring-1 ring-ink/20 focus:outline-none focus:ring-2 focus:ring-matcha-700"
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {contactsOpen && <ContactsManager book={book} onChange={updateBook} signature={signature} onSignatureChange={replaceSignature} />}

      <div className="mt-4 flex flex-wrap gap-2">
        {emails.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => setOpen(open === e.id ? null : e.id)}
            aria-expanded={open === e.id}
            aria-controls={`email-${e.id}`}
            className={`rounded-full px-4 py-2 text-left text-sm font-semibold ring-1 ${
              open === e.id
                ? 'bg-matcha-700 text-butter ring-matcha-700'
                : 'bg-white text-matcha-800 ring-matcha-800/30 hover:bg-matcha-50'
            }`}
          >
            <span aria-hidden="true">{e.icon}</span> {e.title}
          </button>
        ))}
        {!escalation && <p className="self-center text-sm text-ink-soft">No critical values to escalate.</p>}
      </div>

      {current && (
        <Composer
          key={current.id}
          {...current}
          draft={drafts[current.id] ?? {}}
          book={book}
          onChange={(changes) => updateDraft(current.id, changes)}
        />
      )}
    </section>
  )
}

/** A simulated "new message" window. Edited parts win over the template. */
function Composer({ id, title, to, template, draft, book, onChange }) {
  const [copied, setCopied] = useState(null)
  const [notice, setNotice] = useState(null)
  const recipients = { to: draft.to ?? [], cc: draft.cc ?? [] }
  const values = {
    to: formatRecipients(recipients.to),
    cc: formatRecipients(recipients.cc),
    subject: draft.subject ?? template.subject,
    body: draft.body ?? template.body,
  }
  const edited = draft.subject !== undefined || draft.body !== undefined

  async function copy(part) {
    await navigator.clipboard.writeText(values[part])
    setCopied(part)
  }

  /** Adds people to To or Cc; says who was already there instead of repeating them. */
  function add(part, people) {
    const current = recipients[part]
    const has = (p) => current.some((r) => r.email.toLowerCase() === p.email.toLowerCase())
    const already = people.filter(has)
    const fresh = people.filter((p) => !has(p)).map(({ name, email }) => ({ name, email }))
    if (fresh.length > 0) onChange({ [part]: [...current, ...fresh] })
    const label = part === 'to' ? 'To' : 'Cc'
    setNotice(fresh.length === 0 && already.length > 0
      ? `${already.map((p) => p.name || p.email).join(', ')} ${already.length === 1 ? 'is' : 'are'} already in ${label}.`
      : null)
    setCopied(null)
  }

  function remove(part, email) {
    onChange({ [part]: recipients[part].filter((r) => r.email !== email) })
    setNotice(null)
    setCopied(null)
  }

  const text = (part) => ({
    value: values[part],
    onChange: (event) => { onChange({ [part]: event.target.value }); setCopied(null) },
  })

  return (
    <section
      id={`email-${id}`}
      aria-label={title}
      className="mt-4 overflow-hidden rounded-2xl bg-white shadow-xl ring-1 ring-ink/15"
    >
      <div className="flex items-center justify-between gap-3 bg-ink px-4 py-2.5 text-paper">
        <p className="text-sm font-semibold">New message <span className="font-normal text-paper/70">· {to}</span></p>
        {edited && (
          <button
            type="button"
            onClick={() => onChange({ subject: undefined, body: undefined })}
            className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-paper ring-1 ring-paper/40 hover:bg-paper/10"
          >
            Reset to template
          </button>
        )}
      </div>

      {['to', 'cc'].map((part) => (
        <RecipientsRow
          key={part}
          id={id}
          label={part === 'to' ? 'To' : 'Cc'}
          placeholder={part === 'to' ? 'Type an email and press Enter' : 'Optional'}
          people={recipients[part]}
          book={book}
          onAdd={(people) => add(part, people)}
          onRemove={(email) => remove(part, email)}
          copied={copied === part}
          onCopy={() => copy(part)}
        />
      ))}
      {notice && <p role="status" className="border-b border-ink/10 bg-ochre-50 px-4 py-1.5 text-xs text-ochre-700">{notice}</p>}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-ink/10 px-4 py-2">
        <label htmlFor={`${id}-subject`} className="w-14 shrink-0 text-sm text-ink-soft">Subject</label>
        <input
          id={`${id}-subject`}
          {...text('subject')}
          autoComplete="off"
          className="min-w-[13rem] flex-1 bg-transparent py-1 text-sm font-semibold text-ink focus:outline-none"
        />
        <div className="ml-auto">
          <CopyButton label="Copy subject" copied={copied === 'subject'} onClick={() => copy('subject')} disabled={!values.subject.trim()} />
        </div>
      </div>

      <div className="px-4 pb-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={`${id}-body`} className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Body</label>
          <CopyButton label="Copy body" copied={copied === 'body'} onClick={() => copy('body')} />
        </div>
        <textarea
          id={`${id}-body`}
          {...text('body')}
          rows={16}
          className="mt-2 block w-full resize-y rounded-xl bg-paper p-4 text-sm leading-relaxed text-ink ring-1 ring-ink/10 focus:outline-none focus:ring-2 focus:ring-matcha-700"
        />
      </div>
    </section>
  )
}

/** To or Cc: one chip per person (with ×), a box to type more, the "+ Add" menu and Copy. */
function RecipientsRow({ id, label, placeholder, people, book, onAdd, onRemove, copied, onCopy }) {
  const [typed, setTyped] = useState('')
  const [invalid, setInvalid] = useState(false)
  const inputId = `${id}-${label.toLowerCase()}`
  const avatarOf = (email) => book.contacts.find((c) => c.email.toLowerCase() === email.toLowerCase())?.avatar ?? null

  function commit() {
    if (!typed.trim()) return
    const found = parseRecipients(typed)
    if (found.length === 0) {
      setInvalid(true)
      return
    }
    // A name typed before the address is kept; a known contact brings their saved name.
    onAdd(found.map((p) => ({ ...p, name: p.name || book.contacts.find((c) => c.email.toLowerCase() === p.email.toLowerCase())?.name || '' })))
    setTyped('')
    setInvalid(false)
  }

  function onKeyDown(event) {
    if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
      event.preventDefault()
      commit()
    } else if (event.key === 'Backspace' && !typed && people.length > 0) {
      onRemove(people[people.length - 1].email)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-ink/10 px-4 py-2">
      <label htmlFor={inputId} className="w-14 shrink-0 text-sm text-ink-soft">{label}</label>
      <div className="flex min-w-[13rem] flex-1 flex-wrap items-center gap-1.5">
        <ul aria-label={`${label} recipients`} className="contents">
          {people.map((p) => (
            <li key={p.email} title={p.email}
              className="flex items-center gap-1.5 rounded-full bg-matcha-50 py-0.5 pl-0.5 pr-1 text-sm text-ink ring-1 ring-matcha-800/15">
              <Avatar seed={avatarOf(p.email)} size="size-6" />
              <span>{p.name || p.email}</span>
              <button type="button" aria-label={`Remove ${p.name || p.email} from ${label}`} onClick={() => onRemove(p.email)}
                className="grid size-5 place-items-center rounded-full text-ink-soft hover:bg-chili-50 hover:text-chili-700">
                <span aria-hidden="true">×</span>
              </button>
            </li>
          ))}
        </ul>
        <input
          id={inputId}
          value={typed}
          onChange={(event) => { setTyped(event.target.value); setInvalid(false) }}
          onKeyDown={onKeyDown}
          onBlur={commit}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${inputId}-error` : undefined}
          placeholder={people.length ? '' : placeholder}
          autoComplete="off"
          className="min-w-[8rem] flex-1 bg-transparent py-1 text-sm text-ink placeholder:text-ink-soft/60 focus:outline-none aria-invalid:text-chili-700"
        />
        {invalid && <span id={`${inputId}-error`} className="w-full text-xs text-chili-700">Not a valid email address.</span>}
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {book.contacts.length > 0 && <RecipientPicker label={label} book={book} onPick={onAdd} />}
        <CopyButton label={`Copy ${label} recipients`} copied={copied} onClick={onCopy} disabled={people.length === 0} />
      </div>
    </div>
  )
}

/** "+ Add" menu: a whole group or one contact. */
function RecipientPicker({ label, book, onPick }) {
  function choose(event) {
    const [kind, index] = event.target.value.split(':')
    if (kind === 'group') onPick(groupMembers(book, book.groups[Number(index)]))
    if (kind === 'contact') onPick([book.contacts[Number(index)]])
  }
  return (
    <select
      aria-label={`Add to ${label}`}
      value=""
      onChange={choose}
      className="max-w-32 shrink-0 rounded-full bg-white px-2 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
    >
      <option value="" disabled>+ Add</option>
      {book.groups.length > 0 && (
        <optgroup label="Groups">
          {book.groups.map((g, i) => <option key={g.name} value={`group:${i}`}>{g.name}</option>)}
        </optgroup>
      )}
      <optgroup label="Contacts">
        {book.contacts.map((c, i) => <option key={c.email} value={`contact:${i}`}>{c.name || c.email}</option>)}
      </optgroup>
    </select>
  )
}

function CopyButton({ label, copied, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {copied ? 'Copied ✓' : 'Copy'}
    </button>
  )
}

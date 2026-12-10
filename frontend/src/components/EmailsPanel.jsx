import { useState } from 'react'
import { buildEscalationEmail, buildFollowUpEmail } from '../emails'
import { formatSignature, loadSignature, saveSignature } from '../signature'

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

      {signatureOpen && (
        <fieldset id="signature-form" className="mt-4 rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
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
          onChange={(changes) => updateDraft(current.id, changes)}
        />
      )}
    </section>
  )
}

/** A simulated "new message" window. Edited parts win over the template. */
function Composer({ id, title, to, template, draft, onChange }) {
  const [copied, setCopied] = useState(null)
  const values = {
    to: draft.to ?? '',
    cc: draft.cc ?? '',
    subject: draft.subject ?? template.subject,
    body: draft.body ?? template.body,
  }
  const edited = draft.subject !== undefined || draft.body !== undefined

  async function copy(part) {
    await navigator.clipboard.writeText(values[part])
    setCopied(part)
  }
  const field = (part) => ({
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

      <HeaderRow id={id} part="to" label="To" placeholder="name@site.example; …" field={field('to')}
        copyLabel="Copy To recipients" copied={copied === 'to'} onCopy={() => copy('to')} />
      <HeaderRow id={id} part="cc" label="Cc" placeholder="Optional" field={field('cc')}
        copyLabel="Copy Cc recipients" copied={copied === 'cc'} onCopy={() => copy('cc')} />
      <HeaderRow id={id} part="subject" label="Subject" field={field('subject')} bold
        copyLabel="Copy subject" copied={copied === 'subject'} onCopy={() => copy('subject')} />

      <div className="px-4 pb-4 pt-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={`${id}-body`} className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Body</label>
          <CopyButton label="Copy body" copied={copied === 'body'} onClick={() => copy('body')} />
        </div>
        <textarea
          id={`${id}-body`}
          {...field('body')}
          rows={16}
          className="mt-2 block w-full resize-y rounded-xl bg-paper p-4 text-sm leading-relaxed text-ink ring-1 ring-ink/10 focus:outline-none focus:ring-2 focus:ring-matcha-700"
        />
      </div>
    </section>
  )
}

function HeaderRow({ id, part, label, placeholder, field, bold, copyLabel, copied, onCopy }) {
  return (
    <div className="flex items-center gap-3 border-b border-ink/10 px-4 py-2">
      <label htmlFor={`${id}-${part}`} className="w-16 shrink-0 text-sm text-ink-soft">{label}</label>
      <input
        id={`${id}-${part}`}
        {...field}
        placeholder={placeholder}
        autoComplete="off"
        className={`min-w-0 flex-1 bg-transparent py-1 text-sm text-ink placeholder:text-ink-soft/60 focus:outline-none ${bold ? 'font-semibold' : ''}`}
      />
      <CopyButton label={copyLabel} copied={copied} onClick={onCopy} disabled={!field.value.trim()} />
    </div>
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

import { useState } from 'react'
import { buildEscalationEmail, buildFollowUpEmail } from '../emails'

/**
 * Emails a CRA sends after the data review, ready to copy and paste.
 * Built from the validation results with templates: no AI, no cost.
 */
export default function EmailsPanel({ patients, vitalRanges = [], today = new Date() }) {
  const [open, setOpen] = useState(null) // 'follow-up' | 'escalation' | null
  const followUp = buildFollowUpEmail(patients, { today })
  const escalation = buildEscalationEmail(patients, { today, vitalRanges })
  if (!followUp && !escalation) return null

  const emails = [
    followUp && { id: 'follow-up', icon: '📧', title: 'Site follow-up email', to: 'To the site coordinator', email: followUp },
    escalation && { id: 'escalation', icon: '🚨', title: 'Escalation to the medical monitor', to: 'Critical values, possible safety issue', email: escalation },
  ].filter(Boolean)
  const current = emails.find((e) => e.id === open)

  return (
    <section aria-labelledby="emails-heading" className="rounded-2xl bg-white p-5 ring-1 ring-ink/10 sm:p-6">
      <h2 id="emails-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
        Emails ready to copy
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-ink-soft">
        Built from the validation results with templates, not AI. Fill in the names in [brackets]
        and review before sending. Use subject IDs only, never personal data.
      </p>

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
        {!escalation && (
          <p className="self-center text-sm text-ink-soft">No critical values to escalate.</p>
        )}
      </div>

      {current && <EmailPreview key={current.id} {...current} />}
    </section>
  )
}

function EmailPreview({ id, title, to, email }) {
  const [copied, setCopied] = useState(null)
  async function copy(part) {
    await navigator.clipboard.writeText(email[part])
    setCopied(part)
  }
  const mailto = `mailto:?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`

  return (
    <section id={`email-${id}`} aria-label={title} className="mt-4 rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">{to}</p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Subject</p>
          <p className="mt-0.5 break-words font-semibold text-ink">{email.subject}</p>
        </div>
        <CopyButton label="Copy subject" copied={copied === 'subject'} onClick={() => copy('subject')} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Body</p>
        <CopyButton label="Copy body" copied={copied === 'body'} onClick={() => copy('body')} />
      </div>
      <pre className="mt-1.5 max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-white p-4 font-sans text-sm leading-relaxed text-ink ring-1 ring-ink/10">
        {email.body}
      </pre>

      <a href={mailto} className="mt-3 inline-block text-sm font-semibold text-matcha-800 underline hover:text-matcha-700">
        Open in email app
      </a>
    </section>
  )
}

function CopyButton({ label, copied, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
    >
      {copied ? 'Copied ✓' : label}
    </button>
  )
}

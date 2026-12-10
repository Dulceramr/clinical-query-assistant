import { useState } from 'react'
import { draftQueries } from '../api'
import { readAccessCode, saveAccessCode } from '../accessCode'
import IssueList from './IssueList'
import StatusBadge from './StatusBadge'

const PROVIDER_LABELS = { gemini: 'Google Gemini', claude: 'Anthropic Claude' }

/**
 * "Patients to query": the validation results come first, with no AI.
 * AI drafts a query only when the CRA asks: for one patient, or for all at once.
 */
export default function AiQueriesPanel({ patients, vitalRanges = [], onDraftsChange, available = true }) {
  const [drafts, setDrafts] = useState({})          // { [row]: { row, patient_id, query } }
  const [meta, setMeta] = useState(null)            // { provider, model } of the last answer
  const [summary, setSummary] = useState(null)      // only from "Draft all"
  const [summaryOpen, setSummaryOpen] = useState(false)
  const [drafting, setDrafting] = useState(null)    // a row number, 'all' or null
  const [error, setError] = useState(null)
  const [copiedRow, setCopiedRow] = useState(null)
  // Only needed on a public server with access codes (from the link or typed).
  const [accessCode, setAccessCode] = useState(readAccessCode)
  const [askForCode, setAskForCode] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [pending, setPending] = useState(null)      // what to retry once a code is entered

  const withIssues = patients.filter((p) => p.issues.length > 0)

  async function draft(target, code = accessCode) {
    const toSend = target === 'all' ? patients : patients.filter((p) => p.row === target)
    setDrafting(target)
    setError(null)
    try {
      const answer = await draftQueries(toSend, code)
      // Keep only drafts for rows we sent: AI can make mistakes.
      const sentRows = new Set(toSend.map((p) => p.row))
      const next = { ...drafts }
      for (const query of answer.queries) {
        if (sentRows.has(query.row)) next[query.row] = query
      }
      setDrafts(next)
      setMeta({ provider: answer.provider, model: answer.model })
      if (target === 'all') {
        setSummary(answer.summary)
        setSummaryOpen(false)
      }
      setAskForCode(false)
      setPending(null)
      onDraftsChange?.(Object.values(next).sort((a, b) => a.row - b.row))
    } catch (err) {
      if (err.status === 401) {
        setAskForCode(true)
        setPending(target)
      }
      setError(err.status === 401 && code ? 'That access code is not valid.' : err.message)
    } finally {
      setDrafting(null)
    }
  }

  function submitCode(event) {
    event.preventDefault()
    const code = codeInput.trim()
    if (!code) return
    saveAccessCode(code)
    setAccessCode(code)
    draft(pending ?? 'all', code)
  }

  async function copy(query) {
    await navigator.clipboard.writeText(query.query)
    setCopiedRow(query.row)
  }

  return (
    <section aria-labelledby="queries-heading" className="rounded-2xl bg-white p-5 ring-1 ring-ink/10 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 id="queries-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
            Patients to query
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Issues found by the validation rules. When you need it, AI drafts a neutral query for
            the site. Review every draft before sending it. Issues are sent to an external AI
            provider, so use synthetic data only.
          </p>
        </div>
        {available ? (
          <button
            type="button"
            onClick={() => draft('all')}
            disabled={drafting !== null}
            className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-matcha-800
                       ring-1 ring-matcha-800/30 hover:bg-matcha-50 disabled:opacity-50"
          >
            {drafting === 'all' ? 'Drafting all…' : '✨ Draft all with AI'}
          </button>
        ) : (
          <p className="shrink-0 rounded-xl bg-paper px-3 py-2 text-xs text-ink-soft ring-1 ring-ink/10 sm:max-w-56">
            AI drafting needs the backend with an AI API key. Run the app locally to try it.
          </p>
        )}
      </div>

      <div className="mt-5"><Overview patients={patients} /></div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-chili-50 px-4 py-3 text-sm text-chili-700 ring-1 ring-chili-600/20">
          {error}
        </p>
      )}

      {askForCode && (
        <form onSubmit={submitCode} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="access-code" className="block text-sm font-semibold text-ink">Access code</label>
            <input
              id="access-code"
              value={codeInput}
              onChange={(event) => setCodeInput(event.target.value)}
              autoComplete="off"
              maxLength={100}
              className="mt-1 rounded-lg bg-paper px-3 py-1.5 font-mono text-sm ring-1 ring-ink/20 focus:outline-none focus:ring-2 focus:ring-matcha-700"
            />
          </div>
          <button
            type="submit"
            disabled={drafting !== null || !codeInput.trim()}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink/85 disabled:opacity-50"
          >
            Use code
          </button>
        </form>
      )}

      {summary && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setSummaryOpen((open) => !open)}
            aria-expanded={summaryOpen}
            aria-controls="ai-summary"
            className="inline-flex items-center gap-2 text-sm font-semibold text-matcha-800 hover:underline"
          >
            <span aria-hidden="true">{summaryOpen ? '▾' : '▸'}</span>
            {summaryOpen ? 'Hide AI summary' : 'Read AI summary'}
          </button>
          {summaryOpen && (
            <p id="ai-summary" className="mt-2 max-w-3xl font-serif text-xl leading-snug text-ink">{summary}</p>
          )}
        </div>
      )}

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
        {withIssues.map((patient) => (
          <PatientCard
            key={patient.row}
            patient={patient}
            vitalRanges={vitalRanges}
            draft={drafts[patient.row]}
            available={available}
            drafting={drafting === patient.row || drafting === 'all'}
            busy={drafting !== null}
            copied={copiedRow === patient.row}
            onDraft={() => draft(patient.row)}
            onCopy={() => copy(drafts[patient.row])}
          />
        ))}
      </div>

      {meta && (
        <p className="mt-4 text-xs text-ink-soft">
          AI-generated drafts · {PROVIDER_LABELS[meta.provider] ?? meta.provider} · {meta.model}
        </p>
      )}
    </section>
  )
}

/** The numbers at a glance. They come from the validation, not from AI. */
function Overview({ patients }) {
  const count = (test) => patients.filter(test).length
  const items = [
    { n: count((p) => p.status === 'critical'), label: 'critical', className: 'bg-chili-50 text-chili-700' },
    { n: count((p) => p.status === 'warning'), label: 'needs review', className: 'bg-ochre-50 text-ochre-700' },
    { n: count((p) => p.has_missing_data), label: 'missing data', className: 'bg-paper text-ink' },
    { n: count((p) => p.status === 'clean'), label: 'clean', className: 'bg-matcha-50 text-matcha-800' },
  ]
  return (
    <ul aria-label="Overview" className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item.label} className={`rounded-full px-3 py-1 text-sm ring-1 ring-ink/10 ${item.className}`}>
          <span className="font-display text-lg font-bold">{item.n}</span> {item.label}
        </li>
      ))}
    </ul>
  )
}

function PatientCard({ patient, vitalRanges, draft, available, drafting, busy, copied, onDraft, onCopy }) {
  const id = patient.patient_id
  return (
    <article aria-label={`Patient ${id} · row ${patient.row}`} className="rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink">
          {id} <span className="text-sm font-normal text-ink-soft">· row {patient.row}</span>
        </h3>
        <StatusBadge status={patient.status} />
      </header>

      <div className="mt-2"><IssueList issues={patient.issues} vitalRanges={vitalRanges} /></div>

      {draft ? (
        <div className="mt-3 rounded-xl border-l-4 border-matcha-400 bg-white px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Draft query for the site</p>
            <button
              type="button"
              onClick={onCopy}
              aria-label={`Copy query for ${id} (row ${patient.row})`}
              className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
            >
              {copied ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          <p className="mt-1.5 font-serif text-lg leading-snug text-ink">“{draft.query}”</p>
        </div>
      ) : available && (
        <button
          type="button"
          onClick={onDraft}
          disabled={busy}
          aria-label={drafting ? `Drafting query for ${id}…` : `Draft query for ${id} (row ${patient.row}) with AI`}
          className="mt-3 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-matcha-800
                     ring-1 ring-matcha-800/30 hover:bg-matcha-700 hover:text-butter disabled:opacity-50"
        >
          {drafting ? 'Drafting…' : '🤖 Draft query with AI'}
        </button>
      )}
    </article>
  )
}

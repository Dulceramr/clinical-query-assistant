import { useState } from 'react'
import { draftQueries } from '../api'
import { readAccessCode, saveAccessCode } from '../accessCode'
import IssueList from './IssueList'
import StatusBadge from './StatusBadge'

const PROVIDER_LABELS = { gemini: 'Google Gemini', claude: 'Anthropic Claude' }

export default function AiQueriesPanel({ patients, vitalRanges = [], onResult, available = true }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [copiedRow, setCopiedRow] = useState(null)
  const [summaryOpen, setSummaryOpen] = useState(false)
  // Only needed on a public server with access codes (from the link or typed).
  const [accessCode, setAccessCode] = useState(readAccessCode)
  const [askForCode, setAskForCode] = useState(false)
  const [codeInput, setCodeInput] = useState('')

  async function handleDraft(code = accessCode) {
    setLoading(true)
    setError(null)
    try {
      const drafted = await draftQueries(patients, code)
      setResult(drafted)
      setSummaryOpen(false)
      setAskForCode(false)
      onResult?.(drafted)
    } catch (err) {
      if (err.status === 401) setAskForCode(true)
      setError(err.status === 401 && code ? 'That access code is not valid.' : err.message)
    } finally {
      setLoading(false)
    }
  }

  function submitCode(event) {
    event.preventDefault()
    const code = codeInput.trim()
    if (!code) return
    saveAccessCode(code)
    setAccessCode(code)
    handleDraft(code)
  }

  async function copy(query) {
    await navigator.clipboard.writeText(query.query)
    setCopiedRow(query.row)
  }

  return (
    <section aria-labelledby="ai-heading" className="rounded-2xl bg-white p-5 ring-1 ring-ink/10 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="max-w-2xl">
          <h2 id="ai-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
            AI query drafts
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            AI writes a summary and a draft query for each patient with issues.
            Review every draft before sending it to the site. Issues are sent to an external
            AI provider, so use synthetic data only.
          </p>
        </div>
        {available ? (
          <button
            type="button"
            onClick={() => handleDraft()}
            disabled={loading}
            className="shrink-0 rounded-full bg-matcha-700 px-5 py-2.5 text-sm font-semibold text-butter
                       hover:bg-matcha-800 disabled:opacity-50"
          >
            {loading ? 'Drafting…' : '✨ Draft queries with AI'}
          </button>
        ) : (
          <p className="shrink-0 rounded-xl bg-paper px-3 py-2 text-xs text-ink-soft ring-1 ring-ink/10 sm:max-w-56">
            This feature needs the backend with an AI API key. Run the app locally to try it.
          </p>
        )}
      </div>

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
            disabled={loading || !codeInput.trim()}
            className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink/85 disabled:opacity-50"
          >
            Use code
          </button>
        </form>
      )}

      {result && (
        <div className="mt-6 space-y-5">
          <Overview patients={patients} />

          <div>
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
              <p id="ai-summary" className="mt-2 max-w-3xl font-serif text-xl leading-snug text-ink">
                {result.summary}
              </p>
            )}
          </div>

          <section aria-label="Drafted queries" className="grid items-start gap-4 lg:grid-cols-2">
            {result.queries.map((query) => (
              <DraftCard
                key={query.row}
                query={query}
                patient={patients.find((p) => p.row === query.row)}
                vitalRanges={vitalRanges}
                copied={copiedRow === query.row}
                onCopy={() => copy(query)}
              />
            ))}
          </section>

          <p className="text-xs text-ink-soft">
            AI-generated draft · {PROVIDER_LABELS[result.provider] ?? result.provider} · {result.model}
          </p>
        </div>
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

function DraftCard({ query, patient, vitalRanges, copied, onCopy }) {
  const title = `Patient ${query.patient_id} · row ${query.row}`
  return (
    <article aria-label={title} className="flex flex-col rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display text-lg font-bold text-ink">
          {query.patient_id} <span className="text-sm font-normal text-ink-soft">· row {query.row}</span>
        </h3>
        {patient && <StatusBadge status={patient.status} />}
      </header>

      {patient && patient.issues.length > 0 && (
        <div className="mt-2">
          <IssueList issues={patient.issues} vitalRanges={vitalRanges} />
        </div>
      )}

      <div className="mt-3 rounded-xl border-l-4 border-matcha-400 bg-white px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Draft query for the site</p>
          <button
            type="button"
            onClick={onCopy}
            aria-label={`Copy query for ${query.patient_id} (row ${query.row})`}
            className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
          >
            {copied ? 'Copied ✓' : 'Copy'}
          </button>
        </div>
        <p className="mt-1.5 font-serif text-lg leading-snug text-ink">“{query.query}”</p>
      </div>
    </article>
  )
}

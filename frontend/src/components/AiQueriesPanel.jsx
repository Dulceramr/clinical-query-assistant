import { useState } from 'react'
import { draftQueries } from '../api'
import { readAccessCode, saveAccessCode } from '../accessCode'

const PROVIDER_LABELS = { gemini: 'Google Gemini', claude: 'Anthropic Claude' }

export default function AiQueriesPanel({ patients, onResult, available = true }) {
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [copiedRow, setCopiedRow] = useState(null)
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
    <section aria-labelledby="ai-heading" className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="ai-heading" className="text-lg font-semibold text-slate-900">AI query drafts</h2>
          <p className="text-sm text-slate-600">
            AI writes a summary and a draft query for each patient with issues.
            Review every draft before sending it to the site. Issues are sent to an external
            AI provider, so use synthetic data only.
          </p>
        </div>
        {available ? (<button
          type="button"
          onClick={() => handleDraft()}
          disabled={loading}
          className="shrink-0 rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-50"
        >
          {loading ? 'Drafting…' : '✨ Draft queries with AI'}
        </button>) : (
          <p className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600 sm:max-w-56">
            This feature needs the backend with an AI API key. Run the app locally to try it.
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">
          {error}
        </p>
      )}

      {askForCode && (
        <form onSubmit={submitCode} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="access-code" className="block text-sm font-medium text-slate-900">Access code</label>
            <input
              id="access-code"
              value={codeInput}
              onChange={(event) => setCodeInput(event.target.value)}
              autoComplete="off"
              maxLength={100}
              className="mt-1 rounded-lg px-3 py-1.5 text-sm ring-1 ring-slate-300 focus:outline-none focus:ring-2 focus:ring-violet-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !codeInput.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
          >
            Use code
          </button>
        </form>
      )}

      {result && (
        <div className="mt-4 space-y-4">
          <p className="rounded-lg bg-violet-50 px-4 py-3 text-sm text-violet-950">{result.summary}</p>
          <ul aria-label="Drafted queries" className="space-y-3">
            {result.queries.map((query) => (
              <li key={query.row} className="rounded-lg p-3 ring-1 ring-slate-200">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Patient {query.patient_id} · row {query.row}
                  </p>
                  <button
                    type="button"
                    onClick={() => copy(query)}
                    aria-label={`Copy query for ${query.patient_id} (row ${query.row})`}
                    className="text-xs font-medium text-sky-700 hover:underline"
                  >
                    {copiedRow === query.row ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1 text-sm text-slate-800">{query.query}</p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400">AI-generated draft · {PROVIDER_LABELS[result.provider] ?? result.provider} · {result.model}</p>
        </div>
      )}
    </section>
  )
}

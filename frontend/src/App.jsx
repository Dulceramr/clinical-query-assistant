import { useCallback, useEffect, useState } from 'react'
import { readAccessCode } from './accessCode'
import { fetchDemo, isStaticDemo, validateFile } from './api'
import { filterPatients } from './filters'
import { loadSavedRanges, saveRanges } from './storage'
import AiQueriesPanel from './components/AiQueriesPanel'
import ExportButton from './components/ExportButton'
import FilterBar from './components/FilterBar'
import LoadingMessage from './components/LoadingMessage'
import PatientDetail from './components/PatientDetail'
import PatientTable from './components/PatientTable'
import RangesEditor from './components/RangesEditor'
import UploadPanel from './components/UploadPanel'

const REPO_URL = 'https://github.com/Dulceramr/clinical-query-assistant'

export default function App() {
  const staticDemo = isStaticDemo()
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState('all')
  // Selected by row number, because patient IDs can be duplicated.
  const [selectedRow, setSelectedRow] = useState(null)
  // Increases on every load, so the AI panel starts fresh for new data.
  const [loadCount, setLoadCount] = useState(0)
  // null = default ranges. Otherwise { heart_rate: { critical_min, ... }, ... }
  // Starts with the ranges saved in this browser, if any.
  // The online demo has no backend, so it always uses the default ranges.
  const [customRanges, setCustomRanges] = useState(() => (staticDemo ? null : loadSavedRanges()))
  // The last data that loaded (demo or a file), so new ranges can re-validate it.
  const [source, setSource] = useState(null)
  // AI drafts for the current data, so they can be included in the export.
  const [aiQueries, setAiQueries] = useState([])

  // A link like ?code=acme-ana: remember the code and hide it from the address bar right away.
  useEffect(() => { readAccessCode() }, [])

  async function run(nextSource, ranges) {
    setLoading(true)
    setError(null)
    try {
      const data = nextSource.type === 'demo'
        ? await fetchDemo(ranges)
        : await validateFile(nextSource.file, ranges)
      setResult(data)
      setSource(nextSource)
      setFilter('all')
      setSelectedRow(null)
      setLoadCount((n) => n + 1)
      setAiQueries([])
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  function applyRanges(ranges) {
    setCustomRanges(ranges)
    saveRanges(ranges)
    if (source) run(source, ranges)
  }

  const closeDetail = useCallback(() => setSelectedRow(null), [])
  const visiblePatients = result ? filterPatients(result.patients, filter) : []
  const selectedPatient = result?.patients.find((p) => p.row === selectedRow)

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
          <h1 className="text-2xl font-bold text-slate-900">Clinical Query Assistant</h1>
          <p className="text-sm text-slate-600">
            Finds inconsistencies in clinical trial data so CRAs can query sites faster.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          Synthetic data only. The default validation ranges are demo values, not medical criteria.
        </p>

        {staticDemo && (
          <section role="note" aria-label="Online demo" className="rounded-lg bg-sky-50 px-4 py-3 text-sm text-sky-950 ring-1 ring-sky-200">
            <strong>Online demo.</strong> This page has no server, so it shows saved results for the
            sample dataset. Uploading your own CSV, custom ranges and AI drafts need the Python
            backend: <a className="font-medium underline" href={REPO_URL}>run it locally</a>.
          </section>
        )}

        <UploadPanel
          allowUpload={!staticDemo}
          loading={loading}
          onFile={(file) => run({ type: 'file', file }, customRanges)}
          onDemo={() => run({ type: 'demo' }, customRanges)}
        />

        {!staticDemo && <RangesEditor applied={customRanges} onApply={applyRanges} disabled={loading} />}

        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800 ring-1 ring-rose-200">
            {error}
          </p>
        )}

        {loading && <LoadingMessage />}

        {result && !loading && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <FilterBar
                summary={result.summary}
                active={filter}
                onChange={(id) => { setFilter(id); setSelectedRow(null) }}
              />
              <div className="flex items-center gap-3">
                {result.custom_ranges && (
                  <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
                    Custom ranges applied
                  </span>
                )}
                <ExportButton result={result} patients={visiblePatients} filter={filter} aiQueries={aiQueries} />
              </div>
            </div>
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="min-w-0 lg:col-span-2">
                <PatientTable patients={visiblePatients} selectedRow={selectedRow} onSelect={setSelectedRow} />
              </div>
              {selectedPatient && <PatientDetail patient={selectedPatient} onClose={closeDetail} />}
            </div>
            <AiQueriesPanel key={loadCount} available={!staticDemo} patients={result.patients} onResult={(r) => setAiQueries(r.queries)} />
          </>
        )}
      </main>
    </div>
  )
}

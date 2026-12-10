import { useCallback, useEffect, useState } from 'react'
import { readAccessCode } from './accessCode'
import { fetchDemo, isStaticDemo, validateFile } from './api'
import { filterPatients } from './filters'
import { loadSavedRanges, saveRanges } from './storage'
import AiQueriesPanel from './components/AiQueriesPanel'
import EmailsPanel from './components/EmailsPanel'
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
      <header className="bg-matcha-700 text-butter">
        <div className="mx-auto max-w-6xl px-4 pb-7 pt-8 sm:px-6 sm:pb-9 sm:pt-10">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-butter/80">
            For clinical research associates
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold leading-[0.95] tracking-tight sm:text-6xl">
            Clinical <span className="font-serif font-normal italic">Query</span> Assistant
          </h1>
          <p className="mt-3 max-w-xl font-serif text-xl italic leading-snug text-butter/90 sm:text-2xl">
            Finds inconsistencies in clinical trial data so CRAs can query sites faster.
          </p>
        </div>
        <div aria-hidden="true" className="h-2 bg-matcha-400" />
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <p className="rounded-xl bg-ochre-50 px-4 py-2 text-sm text-ochre-700 ring-1 ring-ochre-700/20">
          Synthetic data only. The default validation ranges are demo values, not medical criteria.
        </p>

        {staticDemo && (
          <section role="note" aria-label="Online demo" className="rounded-lg bg-matcha-50 px-4 py-3 text-sm text-ink ring-1 ring-matcha-800/20">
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
          <p role="alert" className="rounded-lg bg-chili-50 px-4 py-3 text-sm text-chili-700 ring-1 ring-chili-600/20">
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
                  <span className="rounded-full bg-matcha-50 px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/20">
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
              {selectedPatient && <PatientDetail patient={selectedPatient} vitalRanges={result.vital_ranges} onClose={closeDetail} />}
            </div>
            <AiQueriesPanel key={loadCount} available={!staticDemo} patients={result.patients} vitalRanges={result.vital_ranges} onDraftsChange={setAiQueries} />
            <EmailsPanel patients={result.patients} vitalRanges={result.vital_ranges} />
          </>
        )}
      </main>
    </div>
  )
}

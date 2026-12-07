import { buildReportRows, downloadCsv, rangesSummary, reportFilename, toCsv } from '../exportCsv'

export default function ExportButton({ result, patients, filter, aiQueries }) {
  function handleExport() {
    const rows = buildReportRows(patients, { aiQueries, ranges: rangesSummary(result) })
    downloadCsv(reportFilename(filter), toCsv(rows))
  }

  const count = patients.length
  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={count === 0}
      className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100 disabled:opacity-40"
    >
      ⬇ Export CSV ({count} {count === 1 ? 'patient' : 'patients'})
    </button>
  )
}

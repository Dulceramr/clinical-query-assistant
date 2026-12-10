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
      className="rounded-full bg-white px-3.5 py-1.5 text-sm font-medium text-ink ring-1 ring-ink/10 hover:bg-matcha-50 disabled:opacity-40"
    >
      ⬇ Export CSV ({count} {count === 1 ? 'patient' : 'patients'})
    </button>
  )
}

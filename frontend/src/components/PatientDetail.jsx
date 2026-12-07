import { useEffect, useRef } from 'react'
import StatusBadge from './StatusBadge'

const CATEGORY_LABELS = { missing_data: 'Missing data', invalid_data: 'Invalid data' }
const SEVERITY_STYLES = {
  critical: 'border-rose-500',
  warning: 'border-amber-500',
}

export default function PatientDetail({ patient, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Move keyboard / screen reader focus to the panel when it opens or changes patient.
  const closeButton = useRef(null)
  useEffect(() => {
    closeButton.current?.focus({ preventScroll: true })
  }, [patient.row])

  return (
    <>
      {/* Phones: dark backdrop; the panel slides over the page as a bottom sheet. */}
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden" />
      <aside
        aria-label="Patient details"
        className="fixed inset-x-0 bottom-0 z-30 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl
                   lg:static lg:z-auto lg:max-h-none lg:self-start lg:rounded-xl lg:shadow-none lg:ring-1 lg:ring-slate-200"
      >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Patient {patient.patient_id}</h2>
          <p className="text-sm text-slate-500">Row {patient.row} in the file</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" ref={closeButton}
          className="rounded-md px-3 py-1 text-2xl leading-none text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          ×
        </button>
      </div>

      <div className="mt-3"><StatusBadge status={patient.status} /></div>

      {patient.issues.length === 0 ? (
        <p className="mt-4 text-sm text-emerald-700">No issues found. Data is clean.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {patient.issues.map((issue) => (
            <li key={issue.rule} className={`border-l-4 pl-3 ${SEVERITY_STYLES[issue.severity]}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {issue.severity} · {CATEGORY_LABELS[issue.category]}
              </p>
              <p className="mt-0.5 text-sm text-slate-800">{issue.message}</p>
            </li>
          ))}
        </ul>
      )}
      </aside>
    </>
  )
}

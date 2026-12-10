import { useEffect, useRef } from 'react'
import IssueList from './IssueList'
import StatusBadge from './StatusBadge'

export default function PatientDetail({ patient, vitalRanges, onClose }) {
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
      <div aria-hidden="true" onClick={onClose} className="fixed inset-0 z-20 bg-ink/40 lg:hidden" />
      <aside
        aria-label="Patient details"
        className="fixed inset-x-0 bottom-0 z-30 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-white p-5 shadow-2xl
                   lg:static lg:z-auto lg:max-h-none lg:self-start lg:rounded-2xl lg:shadow-none lg:ring-1 lg:ring-ink/10"
      >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-ink">Patient {patient.patient_id}</h2>
          <p className="text-sm text-ink-soft">Row {patient.row} in the file</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close details" ref={closeButton}
          className="rounded-md px-3 py-1 text-2xl leading-none text-ink-soft hover:bg-matcha-50 hover:text-ink">
          ×
        </button>
      </div>

      <div className="mt-3"><StatusBadge status={patient.status} /></div>

      {patient.issues.length === 0 ? (
        <p className="mt-4 text-sm text-matcha-800">No issues found. Data is clean.</p>
      ) : (
        <div className="mt-3"><IssueList issues={patient.issues} vitalRanges={vitalRanges} /></div>
      )}
      </aside>
    </>
  )
}

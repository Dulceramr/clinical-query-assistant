import StatusBadge from './StatusBadge'

const cell = 'px-3 py-3 sm:px-4'

export default function PatientTable({ patients, selectedRow, onSelect }) {
  if (patients.length === 0) {
    return <p className="rounded-xl bg-white p-8 text-center text-slate-500 ring-1 ring-slate-200">No patients match this filter.</p>
  }

  return (
    // overflow-x-auto: if the table is still too wide, it scrolls inside its box, not the whole page.
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
      <table aria-label="Patients" className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className={`${cell} hidden sm:table-cell`}>Row</th>
            <th scope="col" className={cell}>Patient ID</th>
            <th scope="col" className={cell}>Status</th>
            <th scope="col" className={cell}>Issues</th>
            <th scope="col" className={cell}><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {patients.map((patient) => (
            <tr
              key={patient.row}
              onClick={() => onSelect(patient.row)}
              className={`cursor-pointer hover:bg-slate-50 ${patient.row === selectedRow ? 'bg-sky-50' : ''}`}
            >
              <td className={`${cell} hidden text-slate-500 sm:table-cell`}>{patient.row}</td>
              <td className={`${cell} font-mono font-medium whitespace-nowrap text-slate-900`}>{patient.patient_id}</td>
              <td className={cell}><StatusBadge status={patient.status} /></td>
              <td className={`${cell} text-slate-600`}>
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  {patient.issues.length}
                  {patient.has_missing_data && (
                    <span className="whitespace-nowrap rounded bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-700">Missing data</span>
                  )}
                </span>
              </td>
              <td className={`${cell} text-right`}>
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); onSelect(patient.row) }}
                  aria-label={`View details for ${patient.patient_id} (row ${patient.row})`}
                  className="-my-2 py-2 text-sm font-medium text-sky-700 hover:underline"
                >
                  View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

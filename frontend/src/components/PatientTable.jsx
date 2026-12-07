import StatusBadge from './StatusBadge'

export default function PatientTable({ patients, selectedRow, onSelect }) {
  if (patients.length === 0) {
    return <p className="rounded-xl bg-white p-8 text-center text-slate-500 ring-1 ring-slate-200">No patients match this filter.</p>
  }

  return (
    <div className="overflow-hidden rounded-xl bg-white ring-1 ring-slate-200">
      <table aria-label="Patients" className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-4 py-3">Row</th>
            <th scope="col" className="px-4 py-3">Patient ID</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">Issues</th>
            <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {patients.map((patient) => (
            <tr
              key={patient.row}
              onClick={() => onSelect(patient.row)}
              className={`cursor-pointer hover:bg-slate-50 ${patient.row === selectedRow ? 'bg-sky-50' : ''}`}
            >
              <td className="px-4 py-3 text-slate-500">{patient.row}</td>
              <td className="px-4 py-3 font-mono font-medium text-slate-900">{patient.patient_id}</td>
              <td className="px-4 py-3"><StatusBadge status={patient.status} /></td>
              <td className="px-4 py-3 text-slate-600">
                {patient.issues.length}
                {patient.has_missing_data && (
                  <span className="ml-2 rounded bg-sky-50 px-1.5 py-0.5 text-xs font-medium text-sky-700">Missing data</span>
                )}
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); onSelect(patient.row) }}
                  aria-label={`View details for ${patient.patient_id} (row ${patient.row})`}
                  className="text-sm font-medium text-sky-700 hover:underline"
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

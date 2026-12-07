import { FILTERS } from '../filters'

export default function FilterBar({ summary, active, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filter patients">
      {FILTERS.map((filter) => {
        const isActive = filter.id === active
        return (
          <button
            key={filter.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(filter.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
              isActive
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
            }`}
          >
            {filter.label}
            <span className={`rounded-md px-1.5 text-xs ${isActive ? 'bg-white/20' : 'bg-slate-100'}`}>
              {summary[filter.countKey]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

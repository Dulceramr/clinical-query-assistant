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
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              isActive
                ? 'bg-ink text-paper'
                : 'bg-white text-ink ring-1 ring-ink/10 hover:bg-matcha-50'
            }`}
          >
            {filter.label}
            <span className={`rounded-full px-1.5 text-xs ${isActive ? 'bg-white/20' : 'bg-paper'}`}>
              {summary[filter.countKey]}
            </span>
          </button>
        )
      })}
    </div>
  )
}

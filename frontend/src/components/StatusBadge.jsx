// Color + icon + text, so the status is clear for color-blind users too.
const STYLES = {
  clean: { icon: '✓', label: 'Clean', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  warning: { icon: '!', label: 'Review', className: 'bg-amber-50 text-amber-800 ring-amber-600/30' },
  critical: { icon: '✕', label: 'Critical', className: 'bg-rose-50 text-rose-700 ring-rose-600/20' },
}

export default function StatusBadge({ status }) {
  const style = STYLES[status]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${style.className}`}>
      <span aria-hidden="true">{style.icon}</span>
      {style.label}
    </span>
  )
}

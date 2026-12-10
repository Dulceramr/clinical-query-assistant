// Color + icon + text, so the status is clear for color-blind users too.
const STYLES = {
  clean: { icon: '✓', label: 'Clean', className: 'bg-matcha-50 text-matcha-800 ring-matcha-800/20' },
  warning: { icon: '!', label: 'Review', className: 'bg-ochre-50 text-ochre-700 ring-ochre-700/25' },
  critical: { icon: '✕', label: 'Critical', className: 'bg-chili-50 text-chili-700 ring-chili-600/20' },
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

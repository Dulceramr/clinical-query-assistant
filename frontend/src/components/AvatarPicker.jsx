import { useId, useState } from 'react'
import Avatar, { FACES } from './Avatar'

const PAGE = 8

/** The default face unless one is chosen; "Customize avatar" shows faces to choose from. */
export default function AvatarPicker({ value, onChange, alwaysOpen = false }) {
  const [toggled, setOpen] = useState(false)
  const open = alwaysOpen || toggled
  const [page, setPage] = useState(0)
  const id = useId()
  const pages = Math.ceil(FACES.length / PAGE)
  const shown = FACES.slice(page * PAGE, page * PAGE + PAGE)
  const small = 'rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50'

  return (
    <div>
      {!alwaysOpen && (
        <div className="flex items-center gap-3">
          <Avatar seed={value} size="size-12" />
          <button type="button" className={small} aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
            Customize avatar
          </button>
        </div>
      )}
      {open && (
        <div id={id} role="group" aria-label="Choose a face" className={`${alwaysOpen ? '' : 'mt-3 '}rounded-xl bg-paper p-3 ring-1 ring-ink/10`}>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {shown.map((seed) => (
              <button
                key={seed}
                type="button"
                aria-label={`Face ${FACES.indexOf(seed) + 1}`}
                aria-pressed={value === seed}
                onClick={() => onChange(seed)}
                className="justify-self-center rounded-full p-0.5 ring-2 ring-transparent hover:ring-matcha-400 aria-pressed:ring-matcha-700"
              >
                <Avatar seed={seed} size="size-11" />
              </button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={small} onClick={() => setPage((p) => (p + 1) % pages)}>More faces</button>
            <button type="button" className={small} aria-pressed={value === null} onClick={() => onChange(null)}>Use default</button>
          </div>
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'

// Illustrated faces from DiceBear's "Jonna" style (CC0 1.0, public domain),
// generated in the browser: no contact data is sent to any server.
// The style is loaded only when the first face is shown (about 18 KB gzipped).
export const FACES = Array.from({ length: 32 }, (_, i) => `face-${i + 1}`)
// The face everyone has until they choose one: neither clearly feminine nor masculine.
export const DEFAULT_FACE = 'neutral-16'

let makerPromise = null
const cache = new Map()

function loadMaker() {
  makerPromise ??= Promise.all([
    import('@dicebear/core'),
    import('@dicebear/styles/jonna.json'),
  ]).then(([{ Avatar: DiceAvatar, Style }, definition]) => {
    const style = new Style(definition.default ?? definition)
    return (seed) => new DiceAvatar(style, { seed }).toString()
  })
  return makerPromise
}

async function faceSrc(seed) {
  if (!cache.has(seed)) {
    const make = await loadMaker()
    cache.set(seed, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(make(seed))}`)
  }
  return cache.get(seed)
}

/** Decorative: the person's name is always written next to it. `seed` null = the default face. */
export default function Avatar({ seed = null, size = 'size-10' }) {
  return (
    <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center overflow-hidden rounded-full bg-matcha-100 ring-2 ring-white`}>
      <Face seed={seed ?? DEFAULT_FACE} />
    </span>
  )
}

function Face({ seed }) {
  const [src, setSrc] = useState(() => cache.get(seed) ?? null)
  useEffect(() => {
    let active = true
    faceSrc(seed).then((url) => { if (active) setSrc(url) }).catch(() => {})
    return () => { active = false }
  }, [seed])
  return src ? <img src={src} alt="" className="size-full" /> : <GenericPerson />
}

/** Shown while the face loads (or if it cannot load): a simple head and shoulders. */
function GenericPerson() {
  return (
    <svg viewBox="0 0 40 40" className="size-full text-matcha-400">
      <circle cx="20" cy="16" r="7" fill="currentColor" />
      <path d="M6 40c1-9 7-13 14-13s13 4 14 13z" fill="currentColor" />
    </svg>
  )
}

/** A little crowd of faces, as an illustration. */
export function FacesCrowd({ seeds = ['face-3', 'face-9', 'face-13', 'face-20', 'face-28'] }) {
  return (
    <span data-testid="faces-crowd" aria-hidden="true" className="flex -space-x-3">
      {seeds.map((seed, i) => (
        <span key={seed} style={{ transform: `rotate(${i % 2 ? 6 : -6}deg)` }}>
          <Avatar seed={seed} size="size-12" />
        </span>
      ))}
    </span>
  )
}

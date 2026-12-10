import { useEffect, useState } from 'react'

// Illustrated faces from DiceBear's "Jonna" style (CC0 1.0, public domain).
// They are generated in the browser from the email, so the same person always
// gets the same face and no contact data is sent to any server.
// The style is loaded only when the first avatar is shown (about 18 KB gzipped).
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

async function avatarSrc(seed) {
  if (!cache.has(seed)) {
    const make = await loadMaker()
    cache.set(seed, `data:image/svg+xml;charset=utf-8,${encodeURIComponent(make(seed))}`)
  }
  return cache.get(seed)
}

const TITLES = /^(dr|dra|mr|mrs|ms|prof)\.?$/i

export function initials(name, email) {
  const words = name.trim().split(/\s+/).filter((w) => w && !TITLES.test(w))
  if (words.length === 0) return email.charAt(0).toUpperCase()
  return words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('')
}

/** Decorative: the person's name is always written next to it. */
export default function Avatar({ name = '', email, size = 'size-10' }) {
  const seed = email.trim().toLowerCase()
  const [src, setSrc] = useState(() => cache.get(seed) ?? null)

  useEffect(() => {
    let active = true
    avatarSrc(seed)
      .then((url) => { if (active) setSrc(url) })
      .catch(() => {}) // the initials stay
    return () => { active = false }
  }, [seed])

  return (
    <span aria-hidden="true" className={`${size} grid shrink-0 place-items-center overflow-hidden rounded-full bg-matcha-100 text-xs font-bold text-matcha-800 ring-2 ring-white`}>
      {src ? <img src={src} alt="" className="size-full" /> : initials(name, email)}
    </span>
  )
}

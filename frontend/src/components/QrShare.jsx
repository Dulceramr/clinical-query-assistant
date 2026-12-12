import { useEffect, useState } from 'react'
import { buildGroupShare } from '../backup'
import { canSealShares, formatShareCode, makeShareCode, sealShare, shareLink } from '../shareCode'

// Longer links make dense QR codes that phone cameras struggle to read from a screen.
const MAX_QR_LINK = 2000
const pageBase = () => `${window.location.origin}${window.location.pathname}`

/** The QR library is loaded only when someone opens a QR code. */
let qrLibrary
const loadQr = () => (qrLibrary ??= import('qrcode-generator').then((m) => m.default))

/** QR modules as one SVG path, so nothing is injected as HTML. */
function qrPath(qr) {
  const size = qr.getModuleCount()
  let d = ''
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (qr.isDark(row, col)) d += `M${col + 4} ${row + 4}h1v1h-1z`
    }
  }
  return { d, size: size + 8 } // 4 modules of white margin on each side
}

/** One group as an encrypted QR code, opened on the other phone with a code said out loud. */
export default function QrShare({ book, groupName, sharedBy, onClose, base = pageBase(), sealOptions }) {
  const [state, setState] = useState({ kind: 'working' })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    async function prepare() {
      if (!canSealShares()) return { kind: 'error', text: 'This browser cannot make QR codes. Use Share to send a file instead.' }
      const code = makeShareCode()
      const link = shareLink(await sealShare(buildGroupShare(book, groupName, { sharedBy }), code, sealOptions), base)
      if (link.length > MAX_QR_LINK) return { kind: 'error', text: 'This group is too big for a QR code. Use Share to send it as a file.' }
      const qrcode = await loadQr()
      const qr = qrcode(0, 'L')
      qr.addData(link)
      qr.make()
      return { kind: 'ready', code, link, ...qrPath(qr) }
    }
    prepare()
      .then((next) => active && setState(next))
      .catch(() => active && setState({ kind: 'error', text: 'Could not make the QR code. Use Share to send a file instead.' }))
    return () => { active = false }
  }, [book, groupName, sharedBy, base, sealOptions])

  async function copyLink() {
    await navigator.clipboard.writeText(state.link)
    setCopied(true)
  }

  return (
    <div className="mt-2 rounded-xl bg-paper p-4 ring-1 ring-ink/10">
      <div className="flex items-start justify-between gap-3">
        <h4 className="font-display text-base font-bold text-ink">QR code · {groupName}</h4>
        <button type="button" onClick={onClose}
          className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50">
          Close
        </button>
      </div>
      {state.kind === 'working' && <p role="status" className="mt-3 text-sm text-ink-soft">Encrypting…</p>}
      {state.kind === 'error' && <p role="alert" className="mt-3 rounded-lg bg-chili-50 px-3 py-2 text-sm text-chili-700">{state.text}</p>}
      {state.kind === 'ready' && (
        <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <svg role="img" aria-label={`QR code to share ${groupName}`} viewBox={`0 0 ${state.size} ${state.size}`}
            shapeRendering="crispEdges" className="size-56 shrink-0 rounded-lg bg-white">
            <path d={state.d} fill="#23241f" />
          </svg>
          <div className="min-w-0 text-sm text-ink">
            <p>Your teammate scans it with the phone camera, then types this code:</p>
            <p data-testid="share-code" className="mt-2 font-mono text-3xl font-bold tracking-widest text-matcha-800">
              {formatShareCode(state.code)}
            </p>
            <p className="mt-2 text-xs text-ink-soft">
              Tell them the code in person or by phone, never in the same message as the QR or the link.
              The contacts are encrypted in this browser; without the code the QR is useless.
            </p>
            <button type="button" onClick={copyLink}
              className="mt-3 rounded-full bg-white px-3 py-1 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50">
              {copied ? 'Link copied ✓' : 'Copy link'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

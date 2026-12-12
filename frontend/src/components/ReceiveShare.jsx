import { useState } from 'react'
import { mergeBooks } from '../backup'
import { loadBook, saveBook } from '../contacts'
import { openShare, readShareToken } from '../shareCode'

/** Removes the shared data from the address bar, so it is not kept in history or copied by accident. */
function forgetLink() {
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
}

/**
 * Shown when the page opens from a shared QR link (…#share=…).
 * Asks for the code, decrypts in the browser and saves the group to Contacts.
 */
export default function ReceiveShare() {
  const [token, setToken] = useState(() => readShareToken(window.location.hash))
  const [code, setCode] = useState('')
  const [state, setState] = useState({ kind: 'idle' }) // idle | opening | error | done

  if (!token) return null

  function close() {
    forgetLink()
    setToken(null)
  }

  async function open(event) {
    event.preventDefault()
    setState({ kind: 'opening' })
    try {
      const shared = await openShare(token, code)
      const before = loadBook()
      const merged = mergeBooks(before, shared.book)
      saveBook(merged)
      forgetLink()
      const added = merged.contacts.length - before.contacts.length
      const group = shared.book.groups[0]?.name
      const from = shared.sharedBy ? `, shared by ${shared.sharedBy}` : ''
      const what = `${added} new contact${added === 1 ? '' : 's'}${group ? ` and the group “${group}”` : ''}`
      setState({ kind: 'done', text: `${what} saved to Contacts${from}.` })
    } catch (error) {
      setState({ kind: 'error', text: error.message })
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-4 sm:items-center">
      <div role="dialog" aria-modal="true" aria-labelledby="receive-share-title"
        className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-ink/10">
        <h2 id="receive-share-title" className="font-display text-2xl font-extrabold text-ink">
          Contacts shared with you
        </h2>
        {state.kind === 'done' ? (
          <>
            <p role="status" className="mt-3 rounded-lg bg-matcha-50 px-3 py-2 text-sm text-matcha-800">{state.text}</p>
            <p className="mt-3 text-sm text-ink-soft">Find them in 👥 Contacts, in the email window, after you load data.</p>
            <button type="button" onClick={() => setToken(null)}
              className="mt-4 rounded-full bg-matcha-700 px-5 py-2 text-sm font-semibold text-butter hover:bg-matcha-800">
              Done
            </button>
          </>
        ) : (
          <form onSubmit={open}>
            <p className="mt-2 text-sm text-ink-soft">
              Type the 8-character code that the person who shared them told you. They are decrypted here,
              in your browser, and saved in this browser only.
            </p>
            {state.kind === 'error' && (
              <p role="alert" className="mt-3 rounded-lg bg-chili-50 px-3 py-2 text-sm text-chili-700">{state.text}</p>
            )}
            <label className="mt-4 block text-sm font-semibold text-ink">Code
              <input value={code} onChange={(e) => setCode(e.target.value)} maxLength={12} autoComplete="off"
                autoCapitalize="characters" spellCheck={false} placeholder="ABCD-2345" autoFocus
                className="mt-1 block w-full rounded-lg bg-white px-3 py-2 font-mono text-xl tracking-widest ring-1 ring-ink/20 focus:outline-none focus:ring-2 focus:ring-matcha-700" />
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="submit" disabled={state.kind === 'opening' || code.trim() === ''}
                className="rounded-full bg-matcha-700 px-5 py-2 text-sm font-semibold text-butter hover:bg-matcha-800 disabled:opacity-50">
                {state.kind === 'opening' ? 'Opening…' : 'Open'}
              </button>
              <button type="button" onClick={close}
                className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50">
                Not now
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

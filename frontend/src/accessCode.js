// Access code for AI drafts on a public server. It can come in the link
// (?code=acme-ana) or be typed by the user, and is remembered in this browser.
export const ACCESS_CODE_KEY = 'clinical-query-assistant.access-code.v1'

const clean = (value) => (value ?? '').trim() || null

export function readAccessCode() {
  const url = new URL(window.location.href)
  const fromLink = clean(url.searchParams.get('code'))
  if (url.searchParams.has('code')) {
    // Hide it from the address bar, so it does not end up in screenshots.
    url.searchParams.delete('code')
    window.history.replaceState(null, '', url.pathname + url.search + url.hash)
  }
  if (fromLink) {
    saveAccessCode(fromLink)
    return fromLink
  }
  try {
    return clean(localStorage.getItem(ACCESS_CODE_KEY))
  } catch {
    return null // storage blocked (private mode): the user can type the code
  }
}

export function saveAccessCode(code) {
  try {
    localStorage.setItem(ACCESS_CODE_KEY, clean(code) ?? '')
  } catch {
    // Not saved, but it still works for this visit.
  }
}

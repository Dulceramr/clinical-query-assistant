// Talks to the FastAPI backend. The URL can be changed with VITE_API_URL.
// `||` and not `??`: in CI an unset variable arrives as an empty string.
export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'
export const MAX_UPLOAD_BYTES = 1024 * 1024 // 1 MB, same limit as the backend

export class ApiError extends Error {
  constructor(message, status = null) {
    super(message)
    this.status = status // HTTP status, or null if the server was not reached
  }
}

/**
 * Online demo mode (GitHub Pages): there is no backend, so the app shows saved
 * sample results. Turned on at build time with VITE_STATIC_DEMO=true.
 */
export function isStaticDemo() {
  return import.meta.env.VITE_STATIC_DEMO === 'true'
}

function needsBackend(feature) {
  return new ApiError(`${feature} is not available in the online demo. Run the app locally to use it.`)
}

/** Checks a file in the browser, before uploading. Returns an error message or null. */
export function checkFile(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Please upload a .csv file.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_UPLOAD_BYTES) return 'The file is too large. Maximum size: 1 MB.'
  return null
}

/** `ranges` is optional: { heart_rate: { critical_min, normal_min, normal_max, critical_max } } */
export async function validateFile(file, ranges = null) {
  if (isStaticDemo()) throw needsBackend('Uploading files')
  const problem = checkFile(file)
  if (problem) throw new ApiError(problem)

  const form = new FormData()
  form.append('file', file)
  if (ranges) form.append('vital_ranges', JSON.stringify(ranges))
  return request('/api/validate', { method: 'POST', body: form })
}

export async function fetchDemo(ranges = null) {
  if (isStaticDemo()) {
    if (ranges) throw needsBackend('Custom ranges')
    // Loaded only when needed, so the normal app does not download it.
    return (await import('./demo/demoResponse.json')).default
  }
  if (!ranges) return request('/api/demo')
  return request('/api/demo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ vital_ranges: ranges }),
  })
}

export function fetchDefaultRanges() {
  return request('/api/vital-ranges')
}

async function request(path, options) {
  let response
  try {
    response = await fetch(`${API_URL}${path}`, options)
  } catch {
    throw new ApiError('Could not reach the server. Is the backend running?')
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const detail = typeof body?.detail === 'string' ? body.detail : null
    throw new ApiError(detail ?? `Request failed (HTTP ${response.status}).`, response.status)
  }
  return body
}

/**
 * Asks the backend to draft queries with AI. Sends the validation results back.
 * `accessCode` is needed only if the server has access codes (a public demo).
 */
export async function draftQueries(patients, accessCode = null) {
  if (isStaticDemo()) throw needsBackend('AI drafting')
  const headers = { 'Content-Type': 'application/json' }
  if (accessCode) headers['X-Access-Code'] = accessCode
  return request('/api/draft-queries', {
    method: 'POST',
    headers,
    body: JSON.stringify({ patients }),
  })
}

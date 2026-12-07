// Talks to the FastAPI backend. The URL can be changed with VITE_API_URL.
export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
export const MAX_UPLOAD_BYTES = 1024 * 1024 // 1 MB, same limit as the backend

export class ApiError extends Error {}

/** Checks a file in the browser, before uploading. Returns an error message or null. */
export function checkFile(file) {
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Please upload a .csv file.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_UPLOAD_BYTES) return 'The file is too large. Maximum size: 1 MB.'
  return null
}

export async function validateFile(file) {
  const problem = checkFile(file)
  if (problem) throw new ApiError(problem)

  const form = new FormData()
  form.append('file', file)
  return request('/api/validate', { method: 'POST', body: form })
}

export function fetchDemo() {
  return request('/api/demo')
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
    throw new ApiError(detail ?? `Request failed (HTTP ${response.status}).`)
  }
  return body
}

/** Asks the backend to draft queries with AI. Sends the validation results back. */
export function draftQueries(patients) {
  return request('/api/draft-queries', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ patients }),
  })
}

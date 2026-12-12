// The sender's signature for the emails, saved in this browser only.
export const SIGNATURE_KEY = 'clinical-query-assistant.signature.v1'
export const SIGNATURE_FIELDS = ['name', 'role', 'company', 'phone', 'email']
export const DEFAULT_SIGNATURE = { name: '', role: 'Clinical Research Associate', company: '', phone: '', email: '' }
const MAX_LENGTH = 100

/** Checks and tidies a saved or imported signature. Returns null if it is not one. */
export function cleanSignature(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null
  const signature = {}
  for (const field of SIGNATURE_FIELDS) {
    const value = data[field] ?? ''
    if (typeof value !== 'string') return null
    signature[field] = value.slice(0, MAX_LENGTH)
  }
  return signature
}

export function loadSignature() {
  try {
    return cleanSignature(JSON.parse(localStorage.getItem(SIGNATURE_KEY))) ?? { ...DEFAULT_SIGNATURE }
  } catch {
    return { ...DEFAULT_SIGNATURE }
  }
}

export function saveSignature(signature) {
  try {
    localStorage.setItem(SIGNATURE_KEY, JSON.stringify(cleanSignature(signature)))
  } catch {
    // Storage blocked: the signature still works until the page is closed.
  }
}

/** The lines under "Kind regards,". The name placeholder stays until a name is typed. */
export function formatSignature(signature) {
  const lines = SIGNATURE_FIELDS.map((field) => signature[field]?.trim()).filter(Boolean)
  if (!signature.name?.trim()) lines.unshift('[Your name]')
  return lines.join('\n')
}

// Saves custom ranges in this browser (localStorage), so they survive a page reload.
import { RANGE_KEYS, VITAL_FIELDS } from './ranges'

export const STORAGE_KEY = 'clinical-query-assistant.vital-ranges.v1'

function isValidRange(values) {
  if (typeof values !== 'object' || values === null) return false
  const numbers = RANGE_KEYS.map((k) => values[k])
  if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n))) return false
  return numbers.every((n, i) => i === 0 || numbers[i - 1] <= n)
}

function isValidPayload(data) {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return false
  const entries = Object.entries(data)
  return entries.length > 0
    && entries.every(([field, values]) => VITAL_FIELDS.includes(field) && isValidRange(values))
}

/** Returns the saved ranges, or null (defaults). Broken saved data is removed. */
export function loadSavedRanges() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw === null) return null
    const data = JSON.parse(raw)
    if (isValidPayload(data)) return data
  } catch {
    // Invalid JSON or storage blocked: fall through to defaults.
  }
  forget()
  return null
}

/** Saves ranges; null (back to defaults) removes them. Never throws. */
export function saveRanges(ranges) {
  try {
    if (ranges) localStorage.setItem(STORAGE_KEY, JSON.stringify(ranges))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage blocked (e.g. private mode): ranges still work for this session.
  }
}

function forget() {
  try { localStorage.removeItem(STORAGE_KEY) } catch { /* storage blocked */ }
}

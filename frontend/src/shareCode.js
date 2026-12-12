// Sharing a group by QR code, with no server: the data is compressed and
// encrypted in the browser with a short code that the sender says out loud.
// The QR holds a link whose data sits after "#", which browsers never send to a server.
import { readBackup } from './backup'

// No 0/O, 1/I/L: easy to read out loud and to type. 31^8 ≈ 8.5 × 10^11 codes.
export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 8
const FORMAT = 1
// PBKDF2 rounds (OWASP's figure for SHA-256): each guess of the code costs this much work.
const DEFAULT_ITERATIONS = 600_000
const MAX_ITERATIONS = 2_000_000
const MAX_TOKEN_LENGTH = 4000
const HEADER = 1 + 4 + 16 + 12 // format, rounds, salt, iv

export function makeShareCode() {
  const chars = []
  // Rejection sampling: bytes 248–255 are skipped so every letter is equally likely.
  const limit = 256 - (256 % CODE_ALPHABET.length)
  while (chars.length < CODE_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && chars.length < CODE_LENGTH) chars.push(CODE_ALPHABET[byte % CODE_ALPHABET.length])
    }
  }
  return chars.join('')
}

export const formatShareCode = (code) => `${code.slice(0, 4)}-${code.slice(4)}`
export const normalizeShareCode = (text) => String(text).toUpperCase().replace(/[^A-Z0-9]/g, '')

async function pipe(bytes, stream) {
  const writer = stream.writable.getWriter()
  writer.write(bytes)
  writer.close()
  return new Uint8Array(await new Response(stream.readable).arrayBuffer())
}

async function keyFor(code, salt, iterations) {
  const base = await crypto.subtle.importKey(
    'raw', new TextEncoder().encode(normalizeShareCode(code)), 'PBKDF2', false, ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

const toBase64Url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const fromBase64Url = (text) =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))

/** Compresses and encrypts a share; returns text that is safe inside a link. */
export async function sealShare(share, code, { iterations = DEFAULT_ITERATIONS } = {}) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const packed = await pipe(new TextEncoder().encode(JSON.stringify(share)), new CompressionStream('deflate-raw'))
  const key = await keyFor(code, salt, iterations)
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed))
  const out = new Uint8Array(HEADER + sealed.length)
  out[0] = FORMAT
  new DataView(out.buffer).setUint32(1, iterations)
  out.set(salt, 5)
  out.set(iv, 21)
  out.set(sealed, HEADER)
  return toBase64Url(out)
}

/** The book inside a sealed share, checked like any imported file. Throws if the code is wrong. */
export async function openShare(token, code) {
  let bytes
  try {
    bytes = fromBase64Url(token)
  } catch {
    throw new Error('This link is damaged.')
  }
  if (bytes.length <= HEADER + 16 || bytes[0] !== FORMAT) throw new Error('This link is damaged.')
  const iterations = new DataView(bytes.buffer).getUint32(1)
  if (iterations < 1 || iterations > MAX_ITERATIONS) throw new Error('This link is damaged.')
  const key = await keyFor(code, bytes.slice(5, 21), iterations)
  let packed
  try {
    packed = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(21, HEADER) }, key, bytes.slice(HEADER))
  } catch {
    throw new Error('That code does not match. Check it with the person who shared it.')
  }
  const text = new TextDecoder().decode(await pipe(new Uint8Array(packed), new DecompressionStream('deflate-raw')))
  const backup = readBackup(text)
  if (!backup) throw new Error('This link is damaged.')
  return backup
}

export const shareLink = (token, base) => `${base}#share=${token}`

/** The sealed data in a page's #hash, or null if there is none or it does not look right. */
export function readShareToken(hash) {
  const match = /^#share=([A-Za-z0-9_-]+)$/.exec(hash ?? '')
  return match && match[1].length <= MAX_TOKEN_LENGTH ? match[1] : null
}

/** Whether this browser can make and open QR shares. */
export const canSealShares = () =>
  typeof CompressionStream === 'function' && typeof crypto?.subtle?.deriveKey === 'function'

// Per-device EDNA login key: non-extractable ECDSA P-256 private key kept in
// IndexedDB (cannot be exported or copied off this device). Login signs a
// server-issued single-use request id — instant and cryptographically secure.
const DB = 'edna-login-keys', STORE = 'keys'
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((res, rej) => {
    const q = fn(db.transaction(STORE, mode).objectStore(STORE))
    q.onsuccess = () => res(q.result)
    q.onerror = () => rej(q.error)
  })
}
const norm = (h: string) => h.trim().toLowerCase()
export const loginMessage = (requestId: string, handle: string) => `openos-login|${requestId}|${norm(handle)}`

export async function createLoginKey(handle: string): Promise<JsonWebKey> {
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  await tx('readwrite', (s) => s.put(kp.privateKey, norm(handle)))
  return crypto.subtle.exportKey('jwk', kp.publicKey)
}

export async function signLogin(requestId: string, handle: string): Promise<string | null> {
  try {
    const key = (await tx('readonly', (s) => s.get(norm(handle)))) as CryptoKey | undefined
    if (!key) return null
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(loginMessage(requestId, handle)))
    return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('')
  } catch { return null }
}

export async function hasLoginKey(handle: string): Promise<boolean> {
  try { return !!(await tx('readonly', (s) => s.get(norm(handle)))) } catch { return false }
}

/** Sign an arbitrary message with this device's login key (raw r||s, 64 bytes). */
export async function signBytes(handle: string, message: string): Promise<Uint8Array | null> {
  try {
    const key = (await tx('readonly', (s) => s.get(norm(handle)))) as CryptoKey | undefined
    if (!key) return null
    return new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(message)))
  } catch { return null }
}

export const linkMessage = (handle: string, x: string, y: string, ts: number) => `openos-link|${norm(handle)}|${x}|${y}|${ts}`

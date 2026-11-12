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
  const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey)
  await tx('readwrite', (s) => s.put(jwk, 'pub:' + norm(handle)))
  return jwk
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

/** Any handle this device already carries a login key for (1 device = 1 EDNA ID). */
export async function anyLoginKeyHandle(): Promise<string | null> {
  try {
    const db = await open()
    return await new Promise((res) => {
      const q = db.transaction(STORE).objectStore(STORE).getAllKeys()
      q.onsuccess = () => {
        const found = (q.result as IDBValidKey[]).find((k) => typeof k === 'string' && !(k as string).startsWith('pub:'))
        res(typeof found === 'string' ? found : null)
      }
      q.onerror = () => res(null)
    })
  } catch { return null }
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

export const mergeMessage = (ownHandle: string, mainHandle: string, ts: number) => `openos-merge|${norm(ownHandle)}|${norm(mainHandle)}|${ts}`

/** Public key of this device's own login key (from its Genesis). */
export async function loginPublicJwk(handle: string): Promise<JsonWebKey | null> {
  try {
    const priv = (await tx('readonly', (s) => s.get(norm(handle)))) as CryptoKey | undefined
    if (!priv) return null
    const pub = (await tx('readonly', (s) => s.get('pub:' + norm(handle)))) as JsonWebKey | undefined
    return pub || null
  } catch { return null }
}

/** After pairing, the same non-copyable key also answers logins for the main account handle. */
export async function aliasLoginKey(fromHandle: string, toHandle: string) {
  const key = await tx('readonly', (s) => s.get(norm(fromHandle)))
  if (key) await tx('readwrite', (s) => s.put(key, norm(toHandle)))
}

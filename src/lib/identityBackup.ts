// Self-sovereign EDNA ID backup: the complete device identity (Genesis chain
// state + device login keypair + passkey credential ids) encrypted into one
// portable file with AES-GCM-256, key derived from the owner's own passphrase
// via PBKDF2-SHA-256 (250k iterations). The file lives OUTSIDE the browser —
// the owner can keep it on a USB stick, in a safe, anywhere. No Apple, no
// Google, no OpenOS server holds a copy: only the owner can restore it.
// Import on any device reinstalls chain + keys, then a normal state sync
// re-registers the device key server-side (merge-safe).
import { bufToB64u, b64uToBuf } from '@/lib/passkeyLogin'
import { exportLoginKeyPair, importLoginKeyPair } from '@/lib/deviceLoginKey'

const CHAIN_KEY = 'ednaIdChainState'
const PASSKEY_PREFIX = 'ednaPasskey:'
const FILE_VERSION = 1
const PBKDF2_ITERATIONS = 250_000

const norm = (h: string) => h.trim().toLowerCase()

export interface IdentityBackupPayload {
  v: number
  handle: string
  createdAt: string
  chain: unknown
  loginKey: { privateJwk: JsonWebKey; publicJwk: JsonWebKey } | null
  passkeyCredentialIds: string[]
}

async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: salt as BufferSource, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

/** True when this device carries an identity worth backing up. */
export function backupAvailable(handle: string): boolean {
  return !!localStorage.getItem(CHAIN_KEY) && !!norm(handle)
}

/**
 * Build the encrypted backup file for `handle` and trigger its download.
 * Returns the file name, or null when there is no identity to export.
 */
export async function exportIdentityBackup(handle: string, passphrase: string): Promise<string | null> {
  const h = norm(handle)
  if (!h || !passphrase) return null
  const chainRaw = localStorage.getItem(CHAIN_KEY)
  if (!chainRaw) return null
  let chain: unknown = null
  try { chain = JSON.parse(chainRaw) } catch { return null }

  const loginKey = await exportLoginKeyPair(h)
  const passkeyCredentialIds: string[] = []
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || ''
      if (k.startsWith(PASSKEY_PREFIX)) {
        const v = localStorage.getItem(k)
        if (v) passkeyCredentialIds.push(v)
      }
    }
  } catch { /* storage scan best-effort */ }

  const payload: IdentityBackupPayload = {
    v: FILE_VERSION,
    handle: h,
    createdAt: new Date().toISOString(),
    chain,
    loginKey,
    passkeyCredentialIds,
  }

  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await deriveKey(passphrase, salt)
  const plain = new TextEncoder().encode(JSON.stringify(payload))
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plain)

  const file = {
    format: 'edna-identity-backup',
    v: FILE_VERSION,
    kdf: { name: 'PBKDF2-SHA-256', iterations: PBKDF2_ITERATIONS, salt: bufToB64u(salt) },
    cipher: { name: 'AES-GCM-256', iv: bufToB64u(iv), data: bufToB64u(cipher) },
  }
  const fileName = `edna-id-${h}.ednaid.json`
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return fileName
}

export interface ImportResult {
  handle: string
  hasChain: boolean
  hasLoginKey: boolean
}

/**
 * Decrypt an identity backup file and reinstall the identity on this device:
 * chain state + ednaHandle into localStorage, login keypair into IndexedDB.
 * The caller should afterwards run the normal state sync so the server
 * re-registers the device key (merge-safe).
 */
export async function importIdentityBackup(fileText: string, passphrase: string): Promise<ImportResult | null> {
  let file: any
  try { file = JSON.parse(fileText) } catch { return null }
  if (file?.format !== 'edna-identity-backup' || file?.v !== FILE_VERSION) return null
  if (!file?.kdf?.salt || !file?.cipher?.iv || !file?.cipher?.data || !passphrase) return null

  try {
    const salt = new Uint8Array(b64uToBuf(file.kdf.salt))
    const iv = new Uint8Array(b64uToBuf(file.cipher.iv))
    const data = b64uToBuf(file.cipher.data)
    const key = await deriveKey(passphrase, salt)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, data)
    const payload = JSON.parse(new TextDecoder().decode(plain)) as IdentityBackupPayload
    const h = norm(payload.handle || '')
    if (!h) return null

    let hasChain = false
    if (payload.chain) {
      localStorage.setItem(CHAIN_KEY, JSON.stringify(payload.chain))
      localStorage.setItem('ednaHandle', h)
      hasChain = true
    }
    let hasLoginKey = false
    if (payload.loginKey?.privateJwk && payload.loginKey?.publicJwk) {
      hasLoginKey = await importLoginKeyPair(h, payload.loginKey.privateJwk, payload.loginKey.publicJwk)
    }
    return { handle: h, hasChain, hasLoginKey }
  } catch {
    // Wrong passphrase or corrupted file — AES-GCM auth tag fails closed.
    return null
  }
}

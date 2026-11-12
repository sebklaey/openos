// EDNA ID passkey login (WebAuthn). Works with platform authenticators —
// Mac (Touch ID), iPhone (Face ID), Android (screen lock / fingerprint) —
// and with the owner's own hardware security keys (YubiKey & co.), which need
// no Apple/Google account at all. Deleting the PWA, clearing the browser
// cache or wiping site data does NOT remove a platform passkey; hardware keys
// live entirely outside the device. RP ID is the parent domain so the passkey
// works on openos.space, www.openos.space and app.openos.space alike.
import { loginMessage, anyLoginKeyHandle } from '@/lib/deviceLoginKey'

const RP_ID = 'openos.space'
const RP_NAME = 'OpenOS · EDNA ID'
const STORE_PREFIX = 'ednaPasskey:'

const norm = (h: string) => h.trim().toLowerCase()

export function bufToB64u(buf: ArrayBuffer | ArrayBufferView): string {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function b64uToBuf(s: string): ArrayBuffer {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes.buffer
}

export interface PasskeyCredential {
  credentialId: string
  spki: string
}

export interface PasskeyAssertion {
  credentialId: string
  authenticatorData: string
  clientDataJSON: string
  signature: string
}

/** True when WebAuthn is available at all (platform authenticator OR hardware security key). */
export async function passkeyAvailable(): Promise<boolean> {
  try {
    return !!window.PublicKeyCredential
  } catch { return false }
}

export function hasPasskey(handle: string): boolean {
  return !!localStorage.getItem(STORE_PREFIX + norm(handle))
}

/**
 * 1 device = 1 EDNA ID: returns the handle of the identity this device already
 * carries (passkey, chain state or IndexedDB login key), or null on a fresh /
 * wiped device. Genesis and account creation must refuse a second identity.
 */
export async function deviceIdentityHandle(): Promise<string | null> {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || ''
      if (k.startsWith(STORE_PREFIX)) return k.slice(STORE_PREFIX.length)
    }
    const h = localStorage.getItem('ednaHandle')
    if (h && localStorage.getItem('ednaIdChainState')) return norm(h)
  } catch { /* storage unavailable */ }
  return anyLoginKeyHandle()
}

/** Create a device-bound passkey during Genesis / device enrollment. */
export async function createPasskey(handle: string): Promise<PasskeyCredential | null> {
  try {
    if (!(await passkeyAvailable())) return null
    const h = norm(handle)
    const challenge = crypto.getRandomValues(new Uint8Array(32))
    const cred = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { id: RP_ID, name: RP_NAME },
        user: { id: new TextEncoder().encode(h.slice(0, 64)), name: h, displayName: `EDNA ID · ${h}` },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
        // No authenticatorAttachment restriction: platform biometrics (Touch ID /
        // Face ID / Android) AND the owner's own hardware security keys
        // (YubiKey & co.) both work — a fully self-sovereign passkey option
        // with no Apple / Google account in the loop.
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        attestation: 'none',
        timeout: 120000,
      },
    })) as PublicKeyCredential | null
    const res = cred?.response as AuthenticatorAttestationResponse | undefined
    const spki = res?.getPublicKey?.()
    if (!cred || !spki) return null
    const out = { credentialId: bufToB64u(cred.rawId), spki: bufToB64u(spki) }
    localStorage.setItem(STORE_PREFIX + h, out.credentialId)
    return out
  } catch { return null }
}

/** Sign a login request with the passkey (system biometric prompt). */
export async function signWithPasskey(requestId: string, handle: string): Promise<PasskeyAssertion | null> {
  try {
    const h = norm(handle)
    const challenge = new TextEncoder().encode(loginMessage(requestId, h))
    const known = localStorage.getItem(STORE_PREFIX + h)
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: RP_ID,
        userVerification: 'required',
        timeout: 120000,
        ...(known ? { allowCredentials: [{ type: 'public-key' as const, id: b64uToBuf(known) }] } : {}),
      },
    })) as PublicKeyCredential | null
    const r = assertion?.response as AuthenticatorAssertionResponse | undefined
    if (!assertion || !r) return null
    localStorage.setItem(STORE_PREFIX + h, bufToB64u(assertion.rawId))
    return {
      credentialId: bufToB64u(assertion.rawId),
      authenticatorData: bufToB64u(r.authenticatorData),
      clientDataJSON: bufToB64u(r.clientDataJSON),
      signature: bufToB64u(r.signature),
    }
  } catch { return null }
}

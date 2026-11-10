export async function verifyStripeSignature(body: string, signature: string | null, secret: string | undefined, now = Date.now()) {
  if (!secret) return { ok: false, reason: 'webhook not configured' }
  if (!signature) return { ok: false, reason: 'missing stripe-signature header' }
  const parts = signature.split(',').map(part => part.trim().split('=', 2))
  const timestamp = parts.find(([key]) => key === 't')?.[1]
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value)
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return { ok: false, reason: 'malformed signature header' }
  if (Math.abs(now / 1000 - Number(timestamp)) > 300) return { ok: false, reason: 'stale webhook timestamp' }
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`))
  const expected = [...new Uint8Array(mac)].map(byte => byte.toString(16).padStart(2, '0')).join('')
  const ok = signatures.some(candidate => {
    if (!/^[0-9a-f]{64}$/.test(candidate)) return false
    let difference = 0
    for (let i = 0; i < expected.length; i++) difference |= expected.charCodeAt(i) ^ candidate.charCodeAt(i)
    return difference === 0
  })
  return { ok, ...(ok ? {} : { reason: 'invalid webhook signature' }) }
}
import { verifyStripeSignature } from './webhook-signature.ts'

const body = '{"type":"checkout.session.completed"}'
const fixture = 'public-test-fixture-not-a-credential'
const timestamp = '1700000000'
async function header() {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(fixture), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`))
  const signature = [...new Uint8Array(mac)].map(byte => byte.toString(16).padStart(2, '0')).join('')
  return `t=${timestamp},v1=${'0'.repeat(64)},v1=${signature}`
}
Deno.test('accepts authentic completed-checkout signature including rotation', async () => {
  if (!(await verifyStripeSignature(body, await header(), fixture, Number(timestamp) * 1000)).ok) throw new Error('Valid signature rejected')
})
Deno.test('rejects tampered checkout body', async () => {
  if ((await verifyStripeSignature(body + ' ', await header(), fixture, Number(timestamp) * 1000)).ok) throw new Error('Tampered body accepted')
})
Deno.test('rejects expired checkout signature', async () => {
  if ((await verifyStripeSignature(body, await header(), fixture, (Number(timestamp) + 301) * 1000)).ok) throw new Error('Stale signature accepted')
})
import { createStripeClient } from '../../supabase/functions/_shared/stripe.ts'
const stripe = createStripeClient('sandbox')
const account = JSON.parse(await Deno.readTextFile('/tmp/browser/billing/test-account.json'))
const secret = await Deno.readTextFile('/tmp/browser/billing/webhook-secret')
async function waitFor<T>(read: () => Promise<T>, ready: (value: T) => boolean): Promise<T> {
  for (let attempt = 0; attempt < 90; attempt++) {
    const value = await read()
    if (ready(value)) return value
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('stripe_test_clock_timeout')
}
async function deliver(event: any) {
  if (event.livemode) throw new Error('refuse_live_event')
  const raw = JSON.stringify(event), timestamp = Math.floor(Date.now() / 1000)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const signature = [...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${raw}`)))].map(n => n.toString(16).padStart(2,'0')).join('')
  const res = await fetch('http://127.0.0.1:8091/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` }, body: raw })
  await res.text()
  if (res.status !== 200) throw new Error('renewal_activation_failed')
}
const clock = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now()/1000), name: 'OpenOS isolated annual renewal test' })
let product: any
try {
  const customer = await stripe.customers.create({ test_clock: clock.id, payment_method: 'pm_card_visa', invoice_settings: { default_payment_method: 'pm_card_visa' }, metadata: { purpose: 'isolated_annual_test' } })
  product = await stripe.products.create({ name: 'OpenOS isolated Professional annual renewal test' })
  const subscription = await stripe.subscriptions.create({ customer: customer.id, items: [{ price_data: { currency: 'eur', unit_amount: 990000, recurring: { interval: 'year' }, product: product.id } }], metadata: { accountId: account.accountId, tier: 'pro', kind: 'license' } })
  if (subscription.livemode || subscription.status !== 'active') throw new Error('sandbox_subscription_not_active')
  const initialEnd = subscription.items.data[0].current_period_end
  // Advance beyond a real yearly billing boundary, not a synthetic invoice fixture.
  await stripe.testHelpers.testClocks.advance(clock.id, { frozen_time: initialEnd + 3600 })
  await waitFor(() => stripe.testHelpers.testClocks.retrieve(clock.id), c => c.status === 'ready')
  const invoices = await waitFor(() => stripe.invoices.list({ customer: customer.id, limit: 10 }), list => list.data.some(i => i.billing_reason === 'subscription_cycle' && i.status === 'paid'))
  const renewal = invoices.data.find(i => i.billing_reason === 'subscription_cycle' && i.status === 'paid')
  if (!renewal || renewal.amount_paid !== 990000) throw new Error('annual_renewal_wrong_amount')
  const events = await waitFor(() => stripe.events.list({ type: 'invoice.paid', limit: 100 }), list => list.data.some((e: any) => e.data.object.id === renewal.id))
  const event = events.data.find((e: any) => e.data.object.id === renewal.id)
  if (!event) throw new Error('renewal_event_missing')
  await deliver(event)
  await deliver(event)
  const current = await stripe.subscriptions.retrieve(subscription.id)
  const expiry = new Date(current.items.data[0].current_period_end * 1000).toISOString()
  const res = await fetch('http://127.0.0.1:8091/account/status', { method: 'POST', headers: { Authorization: `Bearer ${account.accountKey}` } })
  const status = await res.json()
  const licenses = status.licenses.filter((l: any) => l.stripeSessionId === renewal.id)
  if (licenses.length !== 1 || licenses[0].validUntil !== expiry || licenses[0].status !== 'active' || status.balance !== 5400) throw new Error('renewal_account_readback_failed')
  await Deno.writeTextFile('/tmp/browser/billing/annual-results.json', JSON.stringify({ passed: true, amountCents: renewal.amount_paid, currency: 'eur', initialPeriodEnd: new Date(initialEnd*1000).toISOString(), renewedUntil: expiry, duplicateGrantCount: licenses.length, creditBalance: status.balance, mode: 'Stripe sandbox test clock; genuine invoice event manually replayed to isolated ledger' }, null, 2))
  console.log('PASS real Stripe sandbox annual billing boundary: EUR 9900 paid; one license renewal; expiry matches Stripe; balance unchanged')
} finally {
  await stripe.testHelpers.testClocks.del(clock.id)
  if (product) await stripe.products.update(product.id, { active: false })
}
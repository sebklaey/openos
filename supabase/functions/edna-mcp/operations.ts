import { createStripeClient } from '../_shared/stripe.ts'
import { purchaseFromSession, LICENSE_PRICES } from './payment-rules.ts'
import { automationPaused } from './automation-control.ts'

type Grant = (account: string, purchase: any, eventId: string) => Promise<any>
export async function recordEvent(db: any, event: any) {
  if (!/^evt_/.test(event?.id || '') || typeof event?.type !== 'string' || !event?.data?.object?.id) throw new Error('invalid_event')
  const object = event.data.object
  // Never persist customer details, payment instruments or the full Stripe payload.
  const metadata = { accountId: object.metadata?.accountId, kind: object.metadata?.kind, quantity: object.metadata?.quantity, tier: object.metadata?.tier }
  const payload = { id: object.id, metadata, payment_status: object.payment_status,
    currency: object.currency, amount_total: object.amount_total, mode: object.mode,
    setup_intent: typeof object.setup_intent === 'string' ? object.setup_intent : object.setup_intent?.id,
    customer: typeof object.customer === 'string' ? object.customer : object.customer?.id,
    subscription: typeof object.subscription === 'string' ? object.subscription : object.subscription?.id,
    parent: object.parent ? { subscription_details: { subscription: object.parent.subscription_details?.subscription } } : undefined,
    billing_reason: object.billing_reason, status: object.status }
  const { error } = await db.from('edna_payment_events').upsert({ event_id: event.id, event_type: event.type,
    object_id: object.id, account_id: object.metadata?.accountId || null, payload }, { onConflict: 'event_id', ignoreDuplicates: true })
  if (error) throw new Error('event_store_unavailable')
}

export async function processEvent(db: any, eventId: string, grant: Grant) {
  if (await automationPaused(db, 'activation_control')) return { paused: true }
  const { data: row, error } = await db.from('edna_payment_events').select('*').eq('event_id', eventId).single()
  if (error || !row) throw new Error('event_store_unavailable')
  if (['processed', 'ignored'].includes(row.status)) return { duplicate: true }
  const object = row.payload
  try {
    let purchase: any = null
    if (row.event_type === 'checkout.session.completed' && object.mode === 'setup' && object.metadata?.accountId) {
      // Auto top-up card setup: store the payment method reference (no charge).
      const setupIntent: any = await createStripeClient('live').setupIntents.retrieve(object.setup_intent)
      const pmId = setupIntent?.payment_method
      if (!pmId) throw new Error('activation_retry')
      const pm: any = await createStripeClient('live').paymentMethods.retrieve(pmId)
      const { error: saveError } = await db.from('edna_auto_topups').upsert({
        account_id: object.metadata.accountId,
        stripe_customer_id: object.customer || null,
        stripe_payment_method: pmId,
        pm_brand: pm?.card?.brand || null,
        pm_last4: pm?.card?.last4 || null,
        updated_at: new Date().toISOString(),
      })
      if (saveError) throw new Error('event_store_unavailable')
      await finish(db, row, 'processed')
      return { processed: true }
    }
    if (['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(row.event_type)) {
      if (!object.metadata?.accountId) {
        await finish(db, row, 'ignored'); return { ignored: true }
      }
      purchase = purchaseFromSession(object)
      if (!purchase) { await finish(db, row, 'ignored'); return { pendingSettlement: true } }
    } else if (row.event_type === 'invoice.paid') {
      // The initial invoice is fulfilled by Checkout. Renewal invoices extend the paid term.
      if (object.billing_reason === 'subscription_create') { await finish(db, row, 'ignored'); return { ignored: true } }
      const subscriptionId = object.subscription || object.parent?.subscription_details?.subscription
      if (!subscriptionId) { await finish(db, row, 'ignored'); return { ignored: true } }
      const subscription: any = await createStripeClient('live').subscriptions.retrieve(subscriptionId)
      const meta = subscription.metadata || {}
      if (!meta.accountId) { await finish(db, row, 'ignored'); return { ignored: true } }
      const item = subscription.items?.data?.[0]
      if (!Object.hasOwn(LICENSE_PRICES, meta.tier) || item?.price?.unit_amount !== LICENSE_PRICES[meta.tier] || item.price.currency !== 'eur') throw new Error('invalid_renewal')
      const periodEnd = item.current_period_end ?? subscription.current_period_end
      if (!Number.isFinite(periodEnd)) throw new Error('invalid_renewal_period')
      const { error: attributionError } = await db.from('edna_payment_events').update({ account_id: meta.accountId }).eq('event_id', eventId)
      if (attributionError) throw new Error('event_store_unavailable')
      purchase = { accountId: meta.accountId, kind: 'license', quantity: 1, tier: meta.tier, stripeSessionId: object.id,
        subscriptionId, validUntil: new Date(periodEnd * 1000).toISOString() }
    } else if (['invoice.payment_failed', 'checkout.session.async_payment_failed'].includes(row.event_type)) {
      let accountId = object.metadata?.accountId
      const subId = object.subscription || object.parent?.subscription_details?.subscription
      if (!accountId && subId) accountId = (await createStripeClient('live').subscriptions.retrieve(subId)).metadata?.accountId
      const { error: updateError } = await db.from('edna_payment_events').update({ status: 'processed', error_code: 'payment_failed', account_id: accountId || null, updated_at: new Date().toISOString() }).eq('event_id', eventId)
      if (updateError) throw new Error('event_store_unavailable')
      return { paymentFailed: true }
    } else { await finish(db, row, 'ignored'); return { ignored: true } }
    const result = await grant(purchase.accountId, purchase, eventId)
    if (result?.err) throw new Error(result.code || 'activation_retry')
    return { processed: true }
  } catch (error) {
    const allowed = ['invalid_purchase_metadata', 'invalid_session', 'invalid_payment_status', 'invalid_currency', 'invalid_credit_amount', 'invalid_license_amount', 'invalid_renewal', 'invalid_renewal_period', 'ledger_integrity_failed', 'concurrency_conflict', 'account_quarantined']
    const code = error instanceof Error && allowed.includes(error.message) ? error.message : 'activation_retry'
    await db.from('edna_payment_events').update({ status: 'failed', error_code: code, attempts: row.attempts + 1, updated_at: new Date().toISOString() }).eq('event_id', eventId).neq('status', 'processed')
    throw new Error(code)
  }
}
async function finish(db: any, row: any, status: string) {
  const { error } = await db.from('edna_payment_events').update({ status, updated_at: new Date().toISOString() }).eq('event_id', row.event_id).neq('status', 'processed')
  if (error) throw new Error('event_store_unavailable')
}

export async function runOperations(db: any, grant: Grant) {
  if (await automationPaused(db, 'monitoring_control')) return { status: 'paused', code: 'owner_approval_required' }
  // Bounded recovery backstop, not a second authoritative billing ledger.
  const { data: pending, error } = await db.from('edna_payment_events').select('event_id').in('status', ['pending', 'failed']).order('updated_at').limit(50)
  if (error) throw new Error('database_unavailable')
  let failures = 0
  for (const row of pending || []) { try { await processEvent(db, row.event_id, grant) } catch { failures++ } }
  let stripeOk = true
  let reconciliationTruncated = false
  try {
    const events = await createStripeClient('live').events.list({ created: { gte: Math.floor(Date.now() / 1000) - 86400 }, limit: 100 })
    reconciliationTruncated = events.has_more
    for (const event of events.data) {
      if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded', 'checkout.session.async_payment_failed', 'invoice.paid', 'invoice.payment_failed'].includes(event.type)) continue
      await recordEvent(db, event)
      try { await processEvent(db, event.id, grant) } catch { failures++ }
    }
  } catch { stripeOk = false }
  const { count, error: countError } = await db.from('edna_payment_events').select('event_id', { count: 'exact', head: true }).in('status', ['pending', 'failed'])
  if (countError) throw new Error('database_unavailable')
  const { count: paymentFailures, error: failureError } = await db.from('edna_payment_events').select('event_id', { count: 'exact', head: true }).eq('error_code', 'payment_failed').gte('created_at', new Date(Date.now() - 86400000).toISOString())
  if (failureError) throw new Error('database_unavailable')
  const status = !stripeOk || reconciliationTruncated || failures || count || paymentFailures ? 'degraded' : 'operational'
  const { error: writeError } = await db.from('edna_operations').upsert({ key: 'billing', status, code: !stripeOk ? 'stripe_unavailable' : reconciliationTruncated ? 'reconciliation_capacity' : count ? 'activation_delayed' : paymentFailures ? 'payment_failed' : 'ok', checked_at: new Date().toISOString() })
  if (writeError) throw new Error('database_unavailable')
  return { status, stripe: stripeOk, pending: count || 0 }
}
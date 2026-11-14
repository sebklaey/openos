export const LICENSE_PRICES: Record<string, number> = { pro: 990000, business: 2990000, resale: 9900000 }

export function purchaseFromSession(session: any) {
  const meta = session?.metadata
  if (!meta || !/^[a-f0-9]{32}$/.test(meta.accountId || '')) throw new Error('invalid_purchase_metadata')
  if (!/^cs_/.test(session.id || '')) throw new Error('invalid_session')
  if (session.payment_status === 'unpaid') return null
  if (!['paid', 'no_payment_required'].includes(session.payment_status)) throw new Error('invalid_payment_status')
  if (session.currency !== 'eur') throw new Error('invalid_currency')
  if (meta.kind === 'credits') {
    const quantity = Number(meta.quantity)
    if (!Number.isInteger(quantity) || quantity < 100 || quantity > 100000000000 || session.amount_total !== quantity) throw new Error('invalid_credit_amount')
    return { accountId: meta.accountId, kind: 'credits', quantity, stripeSessionId: session.id }
  }
  if (meta.kind !== 'license' || !Object.hasOwn(LICENSE_PRICES, meta.tier) || session.amount_total !== LICENSE_PRICES[meta.tier]) throw new Error('invalid_license_amount')
  return { accountId: meta.accountId, kind: 'license', quantity: 1, tier: meta.tier, stripeSessionId: session.id,
    subscriptionId: typeof session.subscription === 'string' ? session.subscription : session.subscription?.id }
}

export function activeLicense(license: any, now = Date.now()) {
  return license?.status !== 'revoked' && Number.isFinite(Date.parse(license?.validUntil)) && Date.parse(license.validUntil) > now
}

export async function retryConflict<T extends { code?: string }>(operation: () => Promise<T>): Promise<T> {
  let result = await operation()
  for (let attempt = 1; result.code === 'concurrency_conflict' && attempt < 4; attempt++) result = await operation()
  return result
}
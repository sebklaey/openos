import { describe, test, expect } from 'bun:test'
import { purchaseFromSession, activeLicense, retryConflict } from './payment-rules.ts'
const session = { id: 'cs_test_example', metadata: { accountId: 'a'.repeat(32), kind: 'credits', quantity: '100' }, currency: 'eur', amount_total: 100, payment_status: 'paid' }
describe('automated payment activation', () => {
  test('a settled purchase grants its exact credit quantity', () => expect(purchaseFromSession(session)?.quantity).toBe(100))
  test('unsettled payments never grant access', () => expect(purchaseFromSession({ ...session, payment_status: 'unpaid' })).toBeNull())
  test('tampered amounts fail closed', () => expect(() => purchaseFromSession({ ...session, amount_total: 99 })).toThrow())
  test('fractional credits cannot activate', () => expect(() => purchaseFromSession({ ...session, metadata: { ...session.metadata, quantity: '100.5' } })).toThrow())
  test('unknown currency cannot activate', () => expect(() => purchaseFromSession({ ...session, currency: 'usd' })).toThrow())
  test('annual license activation requires the exact tier payment', () => expect(purchaseFromSession({ ...session, amount_total: 990000, metadata: { ...session.metadata, kind: 'license', tier: 'pro' } })?.tier).toBe('pro'))
  test('revoked licenses never provide access despite future expiry', () => expect(activeLicense({ status: 'revoked', validUntil: '2099-01-01' })).toBe(false))
  test('expired licenses no longer provide access', () => expect(activeLicense({ validUntil: '2025-01-01' }, Date.parse('2026-11-10'))).toBe(false))
  test('conflicting ledger writes retry automatically', async () => {
    let calls = 0
    const out = await retryConflict(async () => ++calls < 3 ? { code: 'concurrency_conflict' } : { code: 'ok' })
    expect(out.code).toBe('ok'); expect(calls).toBe(3)
  })
})
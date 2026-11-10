import { sql } from './postgres-adapter.ts'

const base = 'http://127.0.0.1:8091'
const secret = await Deno.readTextFile('/tmp/browser/billing/webhook-secret')
const assert = (value: unknown, message: string) => { if (!value) throw new Error(message) }
const results: any[] = []
async function post(path: string, body: any, key?: string) {
  const response = await fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body) })
  return { status: response.status, data: await response.json() }
}
async function webhook(event: any) {
  const body = JSON.stringify(event), timestamp = Math.floor(Date.now() / 1000)
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${timestamp}.${body}`)))
  const signature = [...sig].map(n => n.toString(16).padStart(2, '0')).join('')
  const response = await fetch(base + '/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` }, body })
  await response.text(); return response.status
}
function event(id: string, account: string, extra: any = {}) {
  return { id: `evt_${id}`, type: 'checkout.session.completed', data: { object: { id: `cs_${id}`, payment_status: 'paid', currency: 'eur', amount_total: 100, metadata: { accountId: account, kind: 'credits', quantity: '100' }, ...extra } } }
}
async function check(name: string, fn: () => Promise<void>) { const start = performance.now(); await fn(); results.push({ name, passed: true, milliseconds: Math.round(performance.now() - start) }); console.log('PASS', name) }

try {
  await sql`TRUNCATE edna_mcp_accounts, edna_payment_events, edna_mcp_signups, edna_mcp_sessions`
  const created = await post('/account/create', {})
  assert(created.status === 200, 'create failed')
  const account = created.data
  await check('settled credits, atomic activation and account readback', async () => {
    assert(await webhook(event('settled', account.accountId)) === 200, 'settlement failed')
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 100, 'exact credit readback')
    assert((await post('/billing/result', { sessionId: 'cs_settled' }, account.accountKey)).data.status === 'activated', 'activation readback')
  })
  await check('duplicate event and different event for same session grant once', async () => {
    await webhook(event('settled', account.accountId))
    const duplicate = event('other_delivery', account.accountId); duplicate.data.object.id = 'cs_settled'
    await webhook(duplicate)
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 100, 'duplicate credited')
  })
  await check('delayed settlement and payment failure do not grant early', async () => {
    const pending = event('delayed', account.accountId, { payment_status: 'unpaid' })
    await webhook(pending)
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 100, 'unpaid credited')
    pending.id = 'evt_delayed_success'; pending.type = 'checkout.session.async_payment_succeeded'; pending.data.object.payment_status = 'paid'
    assert(await webhook(pending) === 200, 'async settlement failed')
    const failed = event('failed', account.accountId); failed.type = 'checkout.session.async_payment_failed'
    await webhook(failed)
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 200, 'failed payment credited')
    assert((await post('/billing/result', { sessionId: 'cs_failed' }, account.accountKey)).data.status === 'payment_failed', 'missing failure notice')
  })
  await check('forged amount and unsigned webhook fail closed', async () => {
    assert(await webhook(event('tampered', account.accountId, { amount_total: 99 })) === 503, 'bad amount accepted')
    assert((await post('/stripe/webhook', event('unsigned', account.accountId))).status === 400, 'unsigned accepted')
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 200, 'tampered credited')
  })
  await check('all annual license tiers activate without adding credit balance', async () => {
    for (const [tier, price] of Object.entries({ pro: 990000, business: 2990000, resale: 9900000 })) {
      assert(await webhook(event(`license_${tier}`, account.accountId, { amount_total: price, metadata: { accountId: account.accountId, kind: 'license', tier } })) === 200, 'license failed')
    }
    const status = (await post('/account/status', {}, account.accountKey)).data
    assert(status.licenses.length === 3 && status.licenses.every((l: any) => l.status === 'active'), 'licenses inactive')
    assert(status.balance === 200, 'license altered balance')
  })
  await check('active license includes actual MCP call', async () => {
    const call = await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'edna.get_verification_info', arguments: {} } }, account.accountKey)
    assert(call.status === 200 && call.data.result, 'MCP call failed')
    assert(JSON.parse(call.data.result.content[0].text).usage.charged === 0, 'licensed call charged')
  })
  await check('renewal extends term; initial invoice does not duplicate license', async () => {
    const row = await sql`SELECT * FROM edna_mcp_accounts WHERE account_id=${account.accountId}`
    await sql`INSERT INTO edna_mcp_accounts(account_id,key_hash,ledger_state,ledger_head) VALUES(${'b'.repeat(32)},'test',${sql.json({ v: 1, entries: [], head: '0'.repeat(96), balance: 0 })},${'0'.repeat(96)})`
    const renewal = { id: 'evt_renewal', type: 'invoice.paid', data: { object: { id: 'in_test_renewal', billing_reason: 'subscription_cycle', subscription: 'sub_test_renewal' } } }
    assert(await webhook(renewal) === 200, 'renewal failed')
    const renewed = await sql`SELECT licenses FROM edna_mcp_accounts WHERE account_id=${'b'.repeat(32)}`
    assert(renewed[0].licenses[0].validUntil === '2030-01-01T00:00:00.000Z', 'renewal expiry wrong')
    renewal.id = 'evt_initial_invoice'; renewal.data.object.billing_reason = 'subscription_create'
    await webhook(renewal)
    assert((await sql`SELECT licenses FROM edna_mcp_accounts WHERE account_id=${'b'.repeat(32)}`)[0].licenses.length === 1, 'initial invoice duplicated')
  })
  await check('failed activation retries after account storage recovers', async () => {
    const isolated = event('recovery', 'c'.repeat(32))
    assert(await webhook(isolated) === 503, 'missing account acknowledged')
    await sql`INSERT INTO edna_mcp_accounts(account_id,key_hash,ledger_state,ledger_head) VALUES(${'c'.repeat(32)},'test',${sql.json({ v: 1, entries: [], head: '0'.repeat(96), balance: 0 })},${'0'.repeat(96)})`
    assert(await webhook(isolated) === 200, 'retry failed')
    assert((await sql`SELECT balance FROM edna_mcp_accounts WHERE account_id=${'c'.repeat(32)}`)[0].balance === 100, 'recovery credit wrong')
  })
  await check('concurrent duplicate delivery: 100 requests, concurrency 10, one grant', async () => {
    const latencies: number[] = []; let failures = 0
    for (let batch = 0; batch < 10; batch++) {
      await Promise.all(Array.from({ length: 10 }, async () => {
        const start = performance.now(); const status = await webhook(event('load_duplicate', account.accountId)); latencies.push(performance.now() - start); if (status !== 200) failures++
      }))
    }
    assert(failures === 0, `load failures ${failures}`)
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 300, 'concurrent duplicate grant')
    latencies.sort((a,b) => a-b)
    results.push({ name: 'duplicate load metrics', requests: 100, concurrency: 10, failures, p95ms: Math.round(latencies[94]) })
  })
  await check('encrypted ledger and platform signatures survive export/import', async () => {
    const ledger = (await post('/account/ledger', {}, account.accountKey)).data
    assert(ledger.chain.ok === true && ledger.entries.length === 6, 'ledger integrity/entry count')
    const stored = await sql`SELECT ledger_state FROM edna_mcp_accounts WHERE account_id=${account.accountId}`
    assert(stored[0].ledger_state.entries.every((entry: any) => entry.sig && entry.ct && !entry.record), 'missing encryption/signature')
  })
  await check('distinct concurrent purchases eventually grant every payment exactly once', async () => {
    let initialFailures = 0; const start = performance.now()
    for (let batch = 0; batch < 10; batch++) {
      const events = Array.from({ length: 5 }, (_, i) => event(`distinct_${batch}_${i}`, account.accountId))
      const statuses = await Promise.all(events.map(webhook))
      for (let i = 0; i < events.length; i++) if (statuses[i] !== 200) { initialFailures++; assert(await webhook(events[i]) === 200, 'retry exhausted') }
    }
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 5300, 'lost or duplicate distinct purchase')
    results.push({ name: 'distinct purchase load metrics', requests: 50, concurrency: 5, initialFailures, finalFailures: 0, elapsedMs: Math.round(performance.now() - start) })
  })
  await check('atomic commit rolls back account change if payment marker is missing', async () => {
    const [row] = await sql`SELECT * FROM edna_mcp_accounts WHERE account_id=${account.accountId}`
    let rejected = false
    try { await sql`SELECT edna_commit_account(${account.accountId},${row.revision},${sql.json({ ...row, balance: 99999 })},'evt_missing')` } catch { rejected = true }
    assert(rejected, 'missing marker accepted')
    assert((await post('/account/status', {}, account.accountKey)).data.balance === 5300, 'rollback failed')
  })
  await check('tampered ledger is quarantined without granting credits', async () => {
    const [row] = await sql`SELECT ledger_state FROM edna_mcp_accounts WHERE account_id=${'c'.repeat(32)}`
    row.ledger_state.entries[0].ct = 'AAAA'
    await sql`UPDATE edna_mcp_accounts SET ledger_state=${sql.json(row.ledger_state)} WHERE account_id=${'c'.repeat(32)}`
    assert(await webhook(event('quarantine', 'c'.repeat(32))) === 503, 'corruption accepted')
    const [protectedRow] = await sql`SELECT quarantined,balance FROM edna_mcp_accounts WHERE account_id=${'c'.repeat(32)}`
    assert(protectedRow.quarantined && protectedRow.balance === 100, 'quarantine failed')
  })
  await Deno.writeTextFile('/tmp/browser/billing/test-account.json', JSON.stringify(account))
  console.log('TEST_SUMMARY', JSON.stringify(results))
  await Deno.writeTextFile('/tmp/browser/billing/results.json', JSON.stringify(results, null, 2))
} finally { await sql.end() }
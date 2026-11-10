import { sql } from './postgres-adapter.ts'

// Deliberately hardcoded loopback: this test must never target customer accounts.
const base = 'http://127.0.0.1:8091'
const secret = await Deno.readTextFile('/tmp/browser/billing/webhook-secret')
const signing = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
const results: unknown[] = []
function assert(value: unknown, message: string) { if (!value) throw new Error(message) }
async function delivery(id: string, account: string) {
  const raw = JSON.stringify({ id: `evt_peak_${id}`, type: 'checkout.session.completed', data: { object: { id: `cs_peak_${id}`, payment_status: 'paid', currency: 'eur', amount_total: 100, metadata: { accountId: account, kind: 'credits', quantity: '100' } } } })
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = [...new Uint8Array(await crypto.subtle.sign('HMAC', signing, new TextEncoder().encode(`${timestamp}.${raw}`)))].map(n => n.toString(16).padStart(2, '0')).join('')
  const start = performance.now()
  const response = await fetch(`${base}/stripe/webhook`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` }, body: raw })
  await response.text()
  return { status: response.status, ms: performance.now() - start }
}
async function parallel<T>(items: T[], concurrency: number, work: (item: T) => Promise<void>) {
  let cursor = 0
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (cursor < items.length) { const item = items[cursor++]; await work(item) }
  }))
}
function measurements(times: number[], start: number) {
  times.sort((a, b) => a - b)
  const elapsed = performance.now() - start
  const percentile = (p: number) => Math.round(times[Math.ceil(times.length * p) - 1] ?? 0)
  return { p50ms: percentile(.5), p95ms: percentile(.95), p99ms: percentile(.99), maximumMs: times.at(-1), elapsedMs: Math.round(elapsed), requestsPerSecond: Math.round(times.length * 1000 / elapsed) }
}
async function account() {
  const id = crypto.randomUUID().replaceAll('-', '')
  await sql`INSERT INTO edna_mcp_accounts(account_id,key_hash,ledger_state,ledger_head) VALUES(${id},'isolated-peak-only',${sql.json({ v: 1, entries: [], head: '0'.repeat(96), balance: 0 })},${'0'.repeat(96)})`
  return id
}
try {
  for (const concurrency of [10, 25, 50, 100]) {
    const accounts: string[] = []
    for (let i = 0; i < 500; i++) accounts.push(await account())
    const times: number[] = []; let failures = 0
    const start = performance.now()
    await parallel(accounts, concurrency, async id => {
      const result = await delivery(id, id)
      times.push(result.ms); if (result.status !== 200) failures++
    })
    const [totals] = await sql`SELECT sum(balance)::int AS credits,count(*)::int AS accounts FROM edna_mcp_accounts WHERE account_id=ANY(${accounts})`
    const [events] = await sql`SELECT count(*)::int AS processed FROM edna_payment_events WHERE account_id=ANY(${accounts}) AND status='processed'`
    assert(failures === 0, `independent accounts failed at concurrency ${concurrency}: ${failures}`)
    assert(totals.credits === 50000 && totals.accounts === 500, 'independent grants lost or duplicated')
    assert(events.processed === 500, 'processed markers missing')
    const result = { scenario: 'independent accounts', concurrency, requests: 500, failures, exactCredits: totals.credits, ...measurements(times, start) }
    results.push(result); console.log(JSON.stringify(result))
  }
  for (const duplicate of [true, false]) {
    const id = await account()
    const items = Array.from({ length: 200 }, (_, n) => duplicate ? `${id}_same` : `${id}_${n}`)
    const pending: string[] = []; const times: number[] = []; let initialFailures = 0
    const start = performance.now()
    await parallel(items, 50, async event => {
      const result = await delivery(event, id); times.push(result.ms)
      if (result.status !== 200) { initialFailures++; pending.push(event) }
    })
    // Model bounded redelivery after a traffic burst, without changing production retry policy.
    for (const event of pending) assert((await delivery(event, id)).status === 200, 'redelivery failed')
    const [row] = await sql`SELECT balance,quarantined FROM edna_mcp_accounts WHERE account_id=${id}`
    const [events] = await sql`SELECT count(*)::int AS processed FROM edna_payment_events WHERE account_id=${id} AND status='processed'`
    const expected = duplicate ? 100 : 20000
    assert(row.balance === expected && !row.quarantined, 'same-account grants lost/duplicated or ledger quarantined')
    assert(events.processed === (duplicate ? 1 : 200), 'same-account processed markers incorrect')
    const result = { scenario: duplicate ? 'duplicate burst' : 'same-account contention and redelivery', concurrency: 50, requests: 200, initialFailures, finalFailures: 0, exactCredits: row.balance, ...measurements(times, start) }
    results.push(result); console.log(JSON.stringify(result))
  }
  await Deno.writeTextFile('/tmp/browser/billing/peak-results.json', JSON.stringify({ environment: 'isolated PostgreSQL, actual payment function, synthetic signed events; not hosted capacity', results }, null, 2))
} finally { await sql.end() }
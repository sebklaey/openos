import { sql } from './postgres-adapter.ts'
const secret = await Deno.readTextFile('/tmp/browser/billing/webhook-secret')
const signing = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
const times: number[] = []
let failed = 0
const accounts: string[] = []
try {
  for (let batch = 0; batch < 10; batch++) {
    await Promise.all(Array.from({ length: 10 }, async () => {
      const id = crypto.randomUUID().replaceAll('-', '')
      accounts.push(id)
      await sql`INSERT INTO edna_mcp_accounts(account_id,key_hash,ledger_state,ledger_head) VALUES(${id},'isolated-load-only',${sql.json({ v: 1, entries: [], head: '0'.repeat(96), balance: 0 })},${'0'.repeat(96)})`
      const raw = JSON.stringify({ id: `evt_scale_${id}`, type: 'checkout.session.completed', data: { object: { id: `cs_scale_${id}`, payment_status: 'paid', currency: 'eur', amount_total: 100, metadata: { accountId: id, kind: 'credits', quantity: '100' } } } })
      const timestamp = Math.floor(Date.now() / 1000)
      const signature = [...new Uint8Array(await crypto.subtle.sign('HMAC', signing, new TextEncoder().encode(`${timestamp}.${raw}`)))].map(n => n.toString(16).padStart(2, '0')).join('')
      const start = performance.now()
      const response = await fetch('http://127.0.0.1:8091/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${timestamp},v1=${signature}` }, body: raw })
      if (response.status !== 200) failed++
      await response.text(); times.push(performance.now() - start)
    }))
  }
  const [totals] = await sql`SELECT sum(balance)::int AS credits,count(*)::int AS accounts FROM edna_mcp_accounts WHERE account_id=ANY(${accounts})`
  if (failed || totals.credits !== 10000 || totals.accounts !== 100) throw new Error('independent account load lost grants')
  times.sort((a,b) => a-b)
  const result = { accounts: 100, requests: 100, concurrency: 10, failures: failed, exactCredits: totals.credits, p50ms: Math.round(times[49]), p95ms: Math.round(times[94]), maximumMs: Math.round(times[99]), environment: 'isolated loopback PostgreSQL and actual Deno payment function, synthetic signed events; not a production capacity guarantee' }
  await Deno.writeTextFile('/tmp/browser/billing/scale-results.json', JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result))
} finally { await sql.end() }
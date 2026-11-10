import postgres from 'npm:postgres@4.1.0'
import '../../supabase/functions/edna-mcp/vendor/edna-ledger.js'
const connect = (database: string) => postgres({ host: '127.0.0.1', port: 55432, database, username: 'test_admin', password: '', ssl: false })
const original = connect('openos_test'), restored = connect('openos_restore')
try {
  for (const table of ['edna_mcp_accounts', 'edna_payment_events', 'edna_mcp_sessions', 'edna_mcp_signups', 'edna_operations']) {
    const before = await original.unsafe(`SELECT md5(string_agg(row_to_json(t)::text, ',' ORDER BY row_to_json(t)::text)) AS digest FROM ${table} t`)
    const after = await restored.unsafe(`SELECT md5(string_agg(row_to_json(t)::text, ',' ORDER BY row_to_json(t)::text)) AS digest FROM ${table} t`)
    if (before[0].digest !== after[0].digest) throw new Error(`restore mismatch ${table}`)
  }
  const masterSecret = await Deno.readTextFile('/tmp/browser/billing/test-master')
  const signingKeyJwk = JSON.parse(await Deno.readTextFile('/tmp/browser/billing/test-signing-key'))
  const { d, ...publicJwk } = signingKeyJwk
  publicJwk.key_ops = ['verify']
  const api = (globalThis as any).EDNALedger
  const rows = await restored`SELECT ledger_state,account_id FROM edna_mcp_accounts WHERE NOT quarantined`
  let entries = 0
  for (const row of rows) {
    const ledger = api.createLedger({ masterSecret, accountId: row.account_id, signingKeyJwk })
    if (!(await ledger.importState(row.ledger_state)).ok || !(await ledger.verifySignatures(publicJwk)).ok) throw new Error('restored ledger cryptographic verification failed')
    entries += ledger.length
  }
  console.log(`Restore verified: five tables identical; ${rows.length} non-quarantined ledgers, ${entries} encrypted/signed entries verified; protected corrupt test account excluded as expected`)
} finally { await original.end(); await restored.end() }
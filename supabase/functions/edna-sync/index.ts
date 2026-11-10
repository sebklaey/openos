// EDNA state sync — hosted on the Lovable-managed Supabase project.
// Account-key based: the caller sends its EDNA account key; no Supabase Auth
// session is required. The function derives the account id exactly like the
// EDNA ledger worker (sha384 of "edna-account-key-v1|<accountKey>") and writes
// with the service-role key, so raw data never depends on a second credential.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

async function sha384Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-384', new TextEncoder().encode(input))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return json({ error: 'JSON body required' }, 400)

  const accountKey = String(body.accountKey || "")
  if (!/^edna[12]_[0-9a-f]{32}$/.test(accountKey)) {
    return json({ error: 'valid accountKey (edna2_…) required' }, 400)
  }
  if (accountKey.startsWith('edna1_')) {
    return json({ error: 'Free-Beta keys (edna1_…) were revoked at the v1.4.1-main.1 go-live — create a production account and purchase credits or a license at https://openos.space/', code: 'beta_key_revoked' }, 403)
  }
  // Same derivation as the EDNA ledger worker (accountIdFromKey) so Supabase
  // rows can be joined with the worker account later.
  const accountId = (await sha384Hex('edna-account-id-v1|' + accountKey)).slice(0, 32)

  const handle = String(body.handle || '').slice(0, 64)
  const appVersion = String(body.app_version || '').slice(0, 32)
  const sessionId = String(body.session_id || crypto.randomUUID()).slice(0, 64)
  const chainExport = body.chain_export ?? null
  const proof = body.proof ?? null
  const ledgerHead = body.ledger_head ? String(body.ledger_head).slice(0, 128) : null

  const service = createClient(supabaseUrl, serviceRoleKey)

  const { error: profileError } = await service.from('profiles').upsert({
    account_id: accountId,
    handle,
    app_version: appVersion,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'account_id' })
  if (profileError) return json({ error: profileError.message }, 500)

  if (chainExport) {
    const { error: snapshotError } = await service.from('edna_chain_snapshots').insert({
      account_id: accountId,
      session_id: sessionId,
      chain_export: chainExport,
      ledger_head: ledgerHead,
    })
    if (snapshotError) return json({ error: snapshotError.message }, 500)
  }

  if (proof && typeof proof === 'object') {
    const { error: usageError } = await service.from('edna_usage_events').insert({
      account_id: accountId,
      session_id: sessionId,
      tool: 'frontend-sync',
      charged: 0,
      balance_after: null,
    })
    if (usageError) return json({ error: usageError.message }, 500)
  }

  return json({
    ok: true,
    account_id: accountId,
    session_id: sessionId,
    synced_at: new Date().toISOString(),
  })
})

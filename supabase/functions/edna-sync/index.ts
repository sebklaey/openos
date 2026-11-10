import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const authHeader = req.headers.get('Authorization') || ''
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'missing bearer token' }, 401)

  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: userData, error: userError } = await authClient.auth.getUser()
  if (userError || !userData.user) return json({ error: userError?.message || 'invalid auth token' }, 401)

  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return json({ error: 'JSON body required' }, 400)

  const user = userData.user
  const service = createClient(supabaseUrl, serviceRoleKey)
  const handle = String(body.handle || user.email || '').slice(0, 64)
  const accountId = body.account_id ? String(body.account_id).slice(0, 64) : null
  const sessionId = String(body.session_id || crypto.randomUUID()).slice(0, 64)
  const chainExport = body.chain_export ?? null
  const proof = body.proof ?? null
  const ledgerHead = body.ledger_head ? String(body.ledger_head).slice(0, 128) : null

  const { error: profileError } = await service.from('profiles').upsert({
    id: user.id,
    handle,
    edna_account_id: accountId,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'id' })

  if (profileError) return json({ error: profileError.message }, 500)

  if (chainExport) {
    const { error: snapshotError } = await service.from('edna_chain_snapshots').insert({
      user_id: user.id,
      session_id: sessionId,
      account_id: accountId,
      chain_export: chainExport,
      ledger_head: ledgerHead,
    })
    if (snapshotError) return json({ error: snapshotError.message }, 500)
  }

  if (proof && typeof proof === 'object') {
    const { error: usageError } = await service.from('edna_usage_events').insert({
      user_id: user.id,
      account_id: accountId,
      session_id: sessionId,
      tool: 'frontend-sync',
      charged: 0,
      balance_after: null,
    })
    if (usageError) return json({ error: usageError.message }, 500)
  }

  return json({ ok: true, user_id: user.id, account_id: accountId, session_id: sessionId, synced_at: new Date().toISOString() })
})

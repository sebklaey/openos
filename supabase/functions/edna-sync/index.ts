// EDNA state sync — hosted on the self-hosted Supabase project (EU).
// Account-key based: the caller sends its EDNA account key; no Supabase Auth
// session is required. The function derives the account id exactly like the
// EDNA ledger worker (sha384 of "edna-account-key-v1|<accountKey>") and writes
// with the service-role key, so raw data never depends on a second credential.
//
// Sync is merge-safe for identity material: passkeys are union-merged into
// edna_linked_devices (kind='passkey') and carried forward across snapshots,
// and a missing loginPublicJwk is inherited from the previous snapshot — so a
// wiped/restore device can never erase the other devices' login credentials.
// body.mode === 'restore' returns the latest chain export instead of writing.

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

// Fixed DER prefix of a P-256 ECDSA SubjectPublicKeyInfo; key = prefix || 04 || x || y.
const SPKI_P256_PREFIX = '3059301306072a8648ce3d020106082a8648ce3d030107034200'
function spkiToXY(spkiB64u: string): { x: string; y: string } | null {
  try {
    const b64 = spkiB64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (spkiB64u.length % 4)) % 4)
    const hex = [...Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))].map((b) => b.toString(16).padStart(2, '0')).join('')
    if (!hex.startsWith(SPKI_P256_PREFIX) || hex.length !== SPKI_P256_PREFIX.length + 130) return null
    const point = hex.slice(SPKI_P256_PREFIX.length)
    if (!point.startsWith('04')) return null
    return { x: point.slice(2, 66), y: point.slice(66, 130) }
  } catch { return null }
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

  const service = createClient(supabaseUrl, serviceRoleKey)

  // Restore mode: a wiped device pulls its latest identity backup (chain export
  // incl. vault + device keys + passkeys) and continues where it left off.
  if (body.mode === 'restore') {
    const { data: snap } = await service.from('edna_chain_snapshots').select('chain_export, created_at').eq('account_id', accountId).order('id', { ascending: false }).limit(1).maybeSingle()
    if (!snap?.chain_export) return json({ error: 'no identity backup for this account yet', code: 'no_backup' }, 404)
    return json({ ok: true, account_id: accountId, chain_export: snap.chain_export, backed_up_at: snap.created_at })
  }

  const handle = String(body.handle || '').slice(0, 64)
  const appVersion = String(body.app_version || '').slice(0, 32)
  const sessionId = String(body.session_id || crypto.randomUUID()).slice(0, 64)
  const chainExport = body.chain_export ?? null
  const proof = body.proof ?? null
  const ledgerHead = body.ledger_head ? String(body.ledger_head).slice(0, 128) : null

  // Carry forward identity material the incoming export does not know about:
  // a restored or freshly reset device must not delete other devices' keys.
  if (chainExport && typeof chainExport === 'object') {
    const { data: prev } = await service.from('edna_chain_snapshots').select('chain_export').eq('account_id', accountId).order('id', { ascending: false }).limit(1).maybeSingle()
    const prevEx: any = prev?.chain_export
    if (prevEx && typeof prevEx === 'object') {
      if (!chainExport.loginPublicJwk && prevEx.loginPublicJwk) chainExport.loginPublicJwk = prevEx.loginPublicJwk
      const merged = new Map<string, any>()
      for (const p of Array.isArray(prevEx.passkeys) ? prevEx.passkeys : []) if (p?.credentialId && p?.spki) merged.set(p.credentialId, p)
      for (const p of Array.isArray(chainExport.passkeys) ? chainExport.passkeys : []) if (p?.credentialId && p?.spki) merged.set(p.credentialId, p)
      if (merged.size) chainExport.passkeys = [...merged.values()]
    }
    // Mirror passkeys into the durable multi-device store.
    for (const p of Array.isArray(chainExport.passkeys) ? chainExport.passkeys : []) {
      if (typeof p?.credentialId !== 'string' || typeof p?.spki !== 'string') continue
      const xy = spkiToXY(p.spki)
      if (!xy) continue
      const { data: existing } = await service.from('edna_linked_devices').select('credential_id').eq('account_id', accountId).eq('kind', 'passkey').eq('credential_id', p.credentialId).maybeSingle()
      if (!existing) {
        await service.from('edna_linked_devices').insert({ account_id: accountId, device_label: 'Passkey (OS keychain)', key_x: xy.x, key_y: xy.y, kind: 'passkey', credential_id: p.credentialId, endorsed_at: new Date().toISOString() })
      }
    }
  }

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

import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config'

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

/**
 * Sync consent-gated app state to the self-hosted Supabase project (EU).
 * The EDNA account key is the only credential — no Supabase Auth login.
 * The edna-sync Edge Function derives the account id from the key
 * (same derivation as the EDNA ledger worker) and writes server-side.
 */
export async function syncEdnaState(accountKey: string, payload: Record<string, unknown>) {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured.')
  const res = await fetch(`${SUPABASE_URL}/functions/v1/edna-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({ accountKey, ...payload }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as any).error || `HTTP ${res.status}`)
  return data
}

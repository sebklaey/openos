import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config'

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
}

async function authRequest(path: string, body: Record<string, unknown>) {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured — set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.')
  const res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as any).error_description || (data as any).msg || `HTTP ${res.status}`)
  return data as { access_token?: string; user?: any }
}

export function signUp(email: string, password: string) {
  return authRequest('signup', { email, password })
}

export function signIn(email: string, password: string) {
  return authRequest('token?grant_type=password', { email, password })
}

export async function syncEdnaState(accessToken: string, payload: Record<string, unknown>) {
  if (!isSupabaseConfigured()) throw new Error('Supabase is not configured.')
  const res = await fetch(`${SUPABASE_URL}/functions/v1/edna-sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as any).error || `HTTP ${res.status}`)
  return data
}

import { EDNA_MCP_URL } from './config'

export type AccountStatus = {
  accountId: string
  handle: string | null
  balance: number
  ledgerHead: string
  ledgerEntries: number
  usageCount: number
  licenses: Array<any>
  activeLicense: any | null
}

type ApiOptions = {
  method?: 'GET' | 'POST' | 'PUT'
  body?: unknown
  accountKey?: string
}

async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (opts.accountKey) headers.Authorization = `Bearer ${opts.accountKey}`
  const res = await fetch(`${EDNA_MCP_URL}${path}`, {
    method: opts.method || 'POST',
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    signal: AbortSignal.timeout(20000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((data as any).error || (data as any).err || `HTTP ${res.status}`)
  return data as T
}

export function createAccount(handle: string) {
  return api<{ accountId: string; accountKey: string; balance: number; note: string }>('/account/create', { body: { handle } })
}

export function accountStatus(accountKey: string) {
  return api<AccountStatus>('/account/status', { accountKey })
}

export function accountLedger(accountKey: string) {
  return api<{ entries: Array<any>; chain: any }>('/account/ledger', { accountKey })
}

// Stripe checkout runs as a Supabase Edge Function on the self-hosted
// project (Stripe secret lives there as an Edge Function secret).
// The Stripe webhook posts fulfillment to the EDNA ledger worker, which
// appends the purchase to the account's credit hash-chain.
export async function createCheckout(accountKey: string, payload: { kind: 'credits'; quantity: number } | { kind: 'license'; tier: string }) {
  return api<{ url: string; id: string }>('/billing/checkout', { body: payload, accountKey })
}

export function paymentResult(accountKey: string, sessionId: string) {
  return api<{ status: string; message: string }>('/billing/result', { accountKey, body: { sessionId } })
}

export type AutoTopupConfig = {
  enabled: boolean
  threshold: number
  quantity: number
  card: { brand: string; last4: string } | null
  last_topup_at: string | null
}

export function autoTopupGet(accountKey: string) {
  return api<AutoTopupConfig>('/billing/auto-topup', { method: 'GET', accountKey })
}

export function autoTopupPut(accountKey: string, cfg: { enabled: boolean; threshold: number; quantity: number }) {
  return api<AutoTopupConfig>('/billing/auto-topup', { method: 'PUT', body: cfg, accountKey })
}

export function autoTopupCardCheckout(accountKey: string, returnUrl: string) {
  return api<{ url: string }>('/billing/auto-topup/checkout', { body: { returnUrl }, accountKey })
}

export function serviceStatus() {  return api<{ status: string; checkedAt: string | null }>('/status', { method: 'GET' })
}

export async function mcpCall(accountKey: string, session: string, tool: string, args: Record<string, any> = {}) {
  const res = await fetch(`${EDNA_MCP_URL}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accountKey}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      method: 'tools/call',
      params: { name: tool, arguments: { ...args, session } },
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || (data as any).error) {
    const message = (data as any).error?.message || `HTTP ${res.status}`
    const err = new Error(message) as Error & { code?: number; data?: any }
    err.code = (data as any).error?.code
    err.data = (data as any).error?.data
    throw err
  }
  const text = (data as any).result?.content?.[0]?.text || '{}'
  try { return JSON.parse(text) } catch { return { raw: text } }
}

/** Exchange a verified EDNA account key for an OAuth sign-in (AI client connect). */
export function oauthSession(accountKey: string) {
  return api<{ tokenHash: string; accountId: string }>('/oauth/session', { accountKey, body: {} })
}

/**
 * Approve (or deny) an AI client's OAuth connection request with the
 * already-logged-in EDNA account. `session` carries the app's live MCP
 * session id so the connected AI lands directly in the user's session.
 * Returns the client redirect to continue the OAuth handshake.
 */
export function oauthComplete(requestId: string, accountKey: string | null, session: string | null, approve = true) {
  return api<{ redirect_to: string; account_id?: string }>('/oauth/complete', {
    body: { request_id: requestId, key: accountKey, session, approve },
  })
}

/**
 * OpenOS identity sign-in: the device's non-extractable login key signs a
 * timestamped challenge; the server returns an oat_ access token for the
 * SAME account as the customer account key.
 */
export function identitySession(handle: string, ts: number, signature: string, human: boolean) {
  return api<{ access_token: string; token_type: string; expires_in: number; account_id: string }>('/identity/session', { body: { handle, ts, signature, human } })
}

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
  method?: 'GET' | 'POST'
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

export function createCheckout(accountKey: string, payload: { kind: 'credits'; quantity: number } | { kind: 'license'; tier: string }) {
  return api<{ url: string; id: string }>('/billing/checkout', { accountKey, body: payload })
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

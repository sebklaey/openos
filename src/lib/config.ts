const env = import.meta.env as Record<string, string | undefined>

export const EDNA_MCP_URL = (env.VITE_EDNA_MCP_URL || 'https://edna-mcp.sebklay.workers.dev').replace(/\/$/, '')
export const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '')
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || ''
export const APP_NAME = 'EDNA — Human Sensoric for AI'
export const LICENSE_CONTACT = 'sebklay@me.com'

export const LICENSE_TIERS = [
  { tier: 'pro', name: 'Professional', priceCents: 990000, scope: '1 production product · fair-use MCP/API/SDK · attribution seal' },
  { tier: 'business', name: 'Business', priceCents: 2990000, scope: 'Up to 5 products / 1M MAU · usage included · priority support' },
  { tier: 'resale', name: 'Enterprise Resale', priceCents: 9900000, scope: 'Sublicensing / resale rights · unlimited end customers · SLA' },
]

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

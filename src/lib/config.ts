const env = import.meta.env as Record<string, string | undefined>

export const EDNA_MCP_URL = (env.VITE_EDNA_MCP_URL || 'https://edna-mcp.sebklay.workers.dev').replace(/\/$/, '')
// EDNA production backend (OpenOS Supabase project) — pinned on purpose:
// hosting platforms inject their own VITE_SUPABASE_* values at build time,
// which would silently repoint the app at the wrong backend.
export const SUPABASE_URL = 'https://fvqqkrxufbrzplcagflt.supabase.co'
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ2cXFrcnh1ZmJyenBsY2FnZmx0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzMzE4MzMsImV4cCI6MjEwOTkwNzgzM30.9sODCBpK_aMretLLdYRB_S8yjqFWcqTBfD47XfvcLF4'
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

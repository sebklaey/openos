const env = import.meta.env as Record<string, string | undefined>

// Same-origin API gateway (openos.space/v1 → edna-mcp). No CORS preflight
// can ever block a method, and the Supabase URL stays server-side.
const defaultMcpUrl = typeof window !== 'undefined' ? `${window.location.origin}/v1` : 'https://openos.space/v1'
export const EDNA_MCP_URL = (env.VITE_EDNA_MCP_URL || defaultMcpUrl).replace(/\/$/, '')
// Self-hosted Supabase project (EU) is the production backend.
// The defaults below keep local dev and static builds pointed at the same project.
export const SUPABASE_URL = (env.VITE_SUPABASE_URL || 'https://bxpbagugwqxzoovicqyq.supabase.co').replace(/\/$/, '')
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ4cGJhZ3Vnd3F4em9vdmljcXlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ0OTc3MDAsImV4cCI6MjExMDA3MzcwMH0.COpsftj09HS9O7ecg7SP7f35EHBHyATkjI3kYhqr7C0'
export const APP_NAME = 'EDNA — Human Sensoric for AI'

export const LICENSE_TIERS = [
  { tier: 'pro', name: 'Professional', priceCents: 990000, scope: '1 production product · fair-use MCP/API/SDK · attribution seal' },
  { tier: 'business', name: 'Business', priceCents: 2990000, scope: 'Up to 5 products / 1M MAU · usage included · priority support' },
  { tier: 'resale', name: 'Enterprise Resale', priceCents: 9900000, scope: 'Sublicensing / resale rights · unlimited end customers · SLA' },
]

export function formatEuro(cents: number): string {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100)
}

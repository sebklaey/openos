const env = import.meta.env as Record<string, string | undefined>

export const EDNA_MCP_URL = (env.VITE_EDNA_MCP_URL || 'https://edna-mcp.sebklay.workers.dev').replace(/\/$/, '')
// Lovable-managed Supabase project is the production backend.
// Lovable injects VITE_SUPABASE_* at build time; the defaults below keep
// non-Lovable builds (local dev, GitHub Pages) pointed at the same project.
export const SUPABASE_URL = (env.VITE_SUPABASE_URL || 'https://fbxzacsslrrmivdzjctx.supabase.co').replace(/\/$/, '')
export const SUPABASE_ANON_KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZieHphY3NzbHJybWl2ZHpqY3R4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU2NDMzNDIsImV4cCI6MjA5MTIxOTM0Mn0.akMcr6cIoAHbvK38LCkayCLq9V1O3GV9ssyxZwlI37I'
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

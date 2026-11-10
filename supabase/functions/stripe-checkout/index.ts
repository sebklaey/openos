// Compatibility endpoint: the account-authenticated MCP billing service owns checkout.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  const headers = { ...corsHeaders, 'Content-Type': 'application/json' }
  if (req.method !== 'POST') return Response.json({ error: 'POST required' }, { status: 405, headers })
  const body = await req.json().catch(() => null)
  if (!body || !/^edna2_[a-f0-9]{32}$/.test(body.accountKey || '')) return Response.json({ error: 'Production account key required' }, { status: 401, headers })
  const url = Deno.env.get('SUPABASE_URL')
  if (!url) return Response.json({ error: 'Payments temporarily unavailable' }, { status: 503, headers })
  try {
    const result = await fetch(`${url}/functions/v1/edna-mcp/billing/checkout`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${body.accountKey}` },
      body: JSON.stringify({ kind: body.kind, quantity: body.quantity, tier: body.tier }), signal: AbortSignal.timeout(20000),
    })
    return new Response(await result.text(), { status: result.status, headers })
  } catch { return Response.json({ error: 'Checkout temporarily unavailable. Please retry later.' }, { status: 503, headers }) }
})

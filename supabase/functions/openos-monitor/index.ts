import { authenticateCronRequest } from '../_shared/cron-auth.ts'
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
Deno.serve(async (req: Request) => {
  const headers = { ...corsHeaders, 'Content-Type': 'application/json' }
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  const denied = authenticateCronRequest(req)
  if (denied) return denied
  if (req.method !== 'POST') return Response.json({ error: 'POST required' }, { status: 405, headers })
  const url = Deno.env.get('SUPABASE_URL')
  const secret = Deno.env.get('LOVABLE_CRON_SECRET')
  if (!url || !secret) return Response.json({ error: 'Monitor unavailable' }, { status: 503, headers })
  try {
    const result = await fetch(`${url}/functions/v1/edna-mcp/operations/run`, {
      method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(50000),
    })
    return new Response(await result.text(), { status: result.status, headers })
  } catch { return Response.json({ error: 'Monitor unavailable' }, { status: 503, headers }) }
})
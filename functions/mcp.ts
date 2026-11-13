// Branded public MCP endpoint: openos.space/mcp → edna-mcp edge function.
// Keeps the public registry entry stable even if the backend moves.
const UPSTREAM = 'https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp/mcp'

export const onRequest: PagesFunction = async ({ request }) => {
  const url = new URL(request.url)
  const target = UPSTREAM + url.search
  const headers = new Headers(request.headers)
  headers.delete('host')
  const init: RequestInit = { method: request.method, headers, redirect: 'manual' }
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body
  const res = await fetch(target, init)
  const out = new Headers(res.headers)
  out.set('x-openos-mcp', 'openos.space')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out })
}

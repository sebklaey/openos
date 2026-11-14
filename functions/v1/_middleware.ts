// Same-origin API gateway: /v1/* → edna-mcp edge function.
// The browser only ever talks to openos.space, so no CORS preflight can
// block a method (PUT auto-top-up failed with "Failed to fetch" because the
// edge function's allow-list lacked PUT — same-origin removes that class of
// bug entirely). The Supabase URL stays server-side.
const UPSTREAM_BASE = 'https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp'

export const onRequest: PagesFunction = async ({ request }) => {
  const url = new URL(request.url)
  const target = UPSTREAM_BASE + url.pathname.replace(/^\/v1/, '') + url.search
  const headers = new Headers(request.headers)
  headers.delete('host')
  const init: RequestInit = { method: request.method, headers, redirect: 'manual' }
  if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body
  const res = await fetch(target, init)
  const out = new Headers(res.headers)
  out.set('x-openos-mcp', 'openos.space')
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out })
}

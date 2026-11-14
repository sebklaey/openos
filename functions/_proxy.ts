// Shared proxy: forwards any openos.space route to the edna-mcp Supabase edge
// function, preserving path + query. Underscore-prefixed → not routed itself.
const UPSTREAM_BASE = 'https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp'

export const proxyToEdnaMcp = () => {
  const onRequest: PagesFunction = async ({ request }) => {
    const url = new URL(request.url)
    const target = UPSTREAM_BASE + url.pathname + url.search
    const headers = new Headers(request.headers)
    headers.delete('host')
    const init: RequestInit = { method: request.method, headers, redirect: 'manual' }
    if (request.method !== 'GET' && request.method !== 'HEAD') init.body = request.body
    const res = await fetch(target, init)
    const out = new Headers(res.headers)
    out.set('x-openos-mcp', 'openos.space')
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out })
  }
  return onRequest
}

import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

// The registered OpenOS client powering the live button below.
// The flow ends at the code callback here (token exchange is server-side only).
const OPENOS_CLIENT_ID = 'ocl_d430bb6ee1f563c5d1f00a67'
const LOGIN_REDIRECT = 'https://openos.space/developers/login'

const Code = ({ title, children }: { title: string; children: string }) => (
  <div className="overflow-hidden rounded-2xl border border-slate-200">
    <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{title}</div>
    <pre className="overflow-x-auto bg-[#0b0e17] p-4 text-[12.5px] leading-relaxed text-slate-200"><code>{children}</code></pre>
  </div>
)

const Step = ({ n, title, children }: { n: string; title: string; children: React.ReactNode }) => (
  <div className="flex gap-4">
    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-sm font-bold text-white">{n}</div>
    <div className="min-w-0 flex-1 pb-10">
      <h3 className="text-lg font-semibold tracking-tight text-slate-900">{title}</h3>
      <div className="mt-3 space-y-4">{children}</div>
    </div>
  </div>
)

const MCP_BASE = 'https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp'

function EvalLicense() {
  const [domain, setDomain] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ token: string; embed: string; expires_at: string } | null>(null)
  const [error, setError] = useState('')

  const mint = async () => {
    const d = domain.trim().toLowerCase()
    if (!d) { setError('Enter the domain the engine should run on.'); return }
    setBusy(true); setError(''); setResult(null)
    try {
      const res = await fetch(`${MCP_BASE}/login/eval_license`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: d }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'License issuance failed.')
      setResult(data)
    } catch (e: any) {
      setError(e?.message || 'License issuance failed. Try again.')
    } finally { setBusy(false) }
  }

  return (
    <div className="mt-5 rounded-3xl border border-slate-200 bg-slate-50 p-6">
      {result ? (
        <div>
          <p className="text-sm font-semibold text-emerald-600">✓ Evaluation license issued (valid until {new Date(result.expires_at).toLocaleDateString()})</p>
          <Code title="html · embed this">{result.embed}</Code>
          <p className="mt-3 text-xs text-slate-500">Locked to your domain. The token verifies fully offline against the public key embedded in the engine build.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={domain}
            onChange={(e) => setDomain(e.target.value.slice(0, 100))}
            onKeyDown={(e) => { if (e.key === 'Enter' && !busy) mint() }}
            placeholder="app.yourdomain.com"
            className="min-w-0 flex-1 rounded-2xl border border-slate-300 bg-white px-4 py-3 font-mono text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100"
          />
          <button
            onClick={mint}
            disabled={busy || !domain.trim()}
            className="rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-px disabled:opacity-40"
          >
            {busy ? 'Signing…' : 'Get 30-day token'}
          </button>
        </div>
      )}
      {error && <p className="mt-2.5 text-[13px] leading-snug text-rose-600">{error}</p>}
    </div>
  )
}

const OpenOSMark = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="dsg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#818cf8" /><stop offset="1" stopColor="#22d3ee" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#dsg)" strokeWidth="2" />
    <path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#dsg)" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="24" r="2.4" fill="url(#dsg)" />
  </svg>
)

export default function DevelopersLogin() {
  const [params] = useSearchParams()
  const [authCode, setAuthCode] = useState('')
  const [denied, setDenied] = useState(false)

  useEffect(() => {
    const code = params.get('code')
    if (code) { setAuthCode(code); window.location.replace(`/account?code=${encodeURIComponent(code)}`) }
    if (params.get('error') === 'access_denied') setDenied(true)
  }, [params])

  const loginUrl = `${window.location.origin}/auth/authorize?client_id=${OPENOS_CLIENT_ID}&redirect_uri=${encodeURIComponent(LOGIN_REDIRECT)}&scope=profile&state=live`

  return (
    <main className="min-h-screen bg-white text-slate-900">
      <div className="mx-auto max-w-3xl px-6 pb-24 pt-16">
        <a href="/" className="text-sm font-medium text-slate-500 hover:text-slate-700">← openos.space</a>

        <div className="mt-10 flex items-center gap-3">
          <OpenOSMark className="h-12 w-12" />
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-indigo-600">Identity · SDK</span>
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight">Login with OpenOS</h1>
        <p className="mt-4 text-lg leading-relaxed text-slate-600">
          Passwordless sign-in for your product — one button, like “Sign in with Google”, except every login
          is backed by an <strong>EDNA ID</strong>: human continuity proven on the user's own device.
          The user types their handle and moves the mouse — no passwords, no keys, nothing to phish.
        </p>

        {/* Live */}
        <div className="mt-10 rounded-3xl border border-slate-200 bg-slate-50 p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Live — try it now</p>
          {authCode ? (
            <div className="mt-3">
              <p className="text-sm font-semibold text-emerald-600">✓ Signed in with OpenOS</p>
              <p className="mt-1 text-sm text-slate-600">
                Your app just received an authorization code (<code className="rounded bg-slate-200 px-1 font-mono text-xs">{authCode.slice(0, 12)}…</code>).
                Your server would now exchange it for an <code className="rounded bg-slate-200 px-1 font-mono text-xs">id_token</code> identifying
                the user — the flow ends here, nothing was stored.
              </p>
              <a href={`/account?code=${encodeURIComponent(authCode)}`} className="mt-5 inline-flex rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white">Open EDNA ID Account →</a>
            </div>
          ) : denied ? (
            <p className="mt-3 text-sm text-slate-600">You cancelled the login — that choice is part of the flow too. Reload to try again.</p>
          ) : (
            <div className="mt-4">
              <a
                href={loginUrl}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-px"
              >
                <OpenOSMark /> Login with OpenOS
              </a>
              <a
                href={`${loginUrl}&mode=genesis`}
                className="ml-3 inline-flex items-center gap-2.5 rounded-2xl border border-indigo-200 bg-white px-5 py-3 text-sm font-semibold text-indigo-700 transition hover:-translate-y-px"
              >
                Create EDNA ID (Genesis)
              </a>
              <p className="mt-2 text-xs text-slate-500">No EDNA ID yet? Create your EDNA ID Account with Genesis — then log in with your handle + live behavior.</p>
            </div>
          )}
        </div>

        <div className="mt-16">
          <Step n="1" title="Register your app">
            <p className="text-sm text-slate-600">One call. The <code className="rounded bg-slate-100 px-1 font-mono text-xs">client_secret</code> is shown once — store it on your server.</p>
            <Code title="bash">{`curl -X POST https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp/login/register \\
  -H 'Content-Type: application/json' \\
  -d '{ "name": "My App", "redirect_uris": ["https://myapp.com/auth/callback"] }'`}</Code>
          </Step>

          <Step n="2" title="Add the button">
            <p className="text-sm text-slate-600">The official button — or any element calling <code className="rounded bg-slate-100 px-1 font-mono text-xs">login()</code>. Your users sign in with their EDNA ID handle and a natural mouse movement. That is the whole login.</p>
            <Code title="html">{`<div id="openos-login"></div>
<script type="module">
  import { renderButton } from '@openos/login'
  renderButton(document.getElementById('openos-login'), {
    clientId: 'ocl_…',
    redirectUri: 'https://myapp.com/auth/callback',
    scope: 'profile',
    state: crypto.randomUUID(),
  })
</script>`}</Code>
          </Step>

          <Step n="3" title="Exchange & verify (server-side)">
            <Code title="typescript">{`import { parseCallback, exchangeCode, verifyIdToken } from '@openos/login'

const { code } = parseCallback(callbackUrl)          // from the redirect
const tokens = await exchangeCode({                  // server only!
  code, clientId: process.env.OPENOS_CLIENT_ID,
  clientSecret: process.env.OPENOS_CLIENT_SECRET,
})
const user = await verifyIdToken(tokens.id_token, { audience: 'ocl_…' })
// user.sub = stable EDNA account id → your user key`}</Code>
          </Step>
        </div>

        <h2 className="mt-8 text-xl font-bold tracking-tight">Endpoint reference</h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2.5">Endpoint</th><th className="px-4 py-2.5">Method</th><th className="px-4 py-2.5">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono text-[12.5px]">
              {[
                ['/login/register', 'POST', 'Register app → client_id + one-time secret'],
                ['/login/begin', 'POST', 'Open a login request (consent page)'],
                ['/login/request', 'GET', 'Public request info for the consent page'],
                ['/login/handle_start', 'POST', 'Start EDNA ID login: handle → challenge'],
                ['/login/verify', 'POST', 'Live Chladni pattern vs vault — 3 × 100 % → code'],
                ['/login/token', 'POST', 'Code + secret → access_token + id_token'],
                ['/login/userinfo', 'GET', 'Bearer token → profile'],
                ['/login/jwks', 'GET', 'Public ES256 keys (OIDC-compatible)'],
              ].map(([e, m, p]) => (
                <tr key={e}><td className="px-4 py-2.5 text-indigo-600">{e}</td><td className="px-4 py-2.5">{m}</td><td className="px-4 py-2.5 font-sans text-slate-600">{p}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-16 text-xl font-bold tracking-tight">Evaluation license — self-service</h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          The production engine builds are license-gated (CNSA 2.0, ECDSA P-384): they run only on licensed
          domains. Enter yours and get a 30-day evaluation token instantly — signed server-side, no signup.
        </p>
        <EvalLicense />

        <div className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-relaxed text-slate-600">
          <strong className="text-slate-800">Rules that protect your users:</strong> redirect URIs must exactly match the registered
          allowlist (https only, localhost exempt for development) · authorization codes are single-use and live 10 minutes ·
          id_tokens are ES256-signed, verifiable offline via JWKS · users authenticate with their EDNA ID handle and their
          live Chladni pattern (3 consecutive 100% matches against their own synced vault) — no password, no account key.
          EDNA ID is created free at{' '}
          <a href="/app#account" className="text-indigo-600 hover:underline">openos.space/app</a>.
          License (EPCAL-1.0):{' '}
          <a href="/EPCAL-1.0.txt" className="text-indigo-600 hover:underline">openos.space/EPCAL-1.0.txt</a> — the SDK is distributed to licensed customers.
        </div>
      </div>
    </main>
  )
}

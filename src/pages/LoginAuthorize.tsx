import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { EDNA_MCP_URL } from '@/lib/config'

type BeginInfo = { request_id: string; client_name: string; scope: string }

const OpenOSMark = ({ className = 'h-10 w-10' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="osg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#818cf8" />
        <stop offset="1" stopColor="#22d3ee" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#osg)" strokeWidth="2" />
    <path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#osg)" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="24" r="2.4" fill="url(#osg)" />
  </svg>
)

export default function LoginAuthorize() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const clientId = params.get('client_id') || ''
  const redirectUri = params.get('redirect_uri') || ''
  const scope = params.get('scope') || 'profile'
  const state = params.get('state') || ''

  const [info, setInfo] = useState<BeginInfo | null>(null)
  const [fatal, setFatal] = useState('')
  const [error, setError] = useState('')
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!clientId || !redirectUri) { setFatal('This login link is incomplete. Start again from the app you came from.'); return }
    ;(async () => {
      try {
        const res = await fetch(`${EDNA_MCP_URL}/login/begin`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ client_id: clientId, redirect_uri: redirectUri, scope, state }),
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Login could not be started.')
        setInfo(data)
      } catch (e: any) {
        setFatal(e?.message || 'Login service temporarily unavailable.')
      }
    })()
  }, [clientId, redirectUri, scope, state])

  const approve = async () => {
    const k = key.trim()
    if (!/^edna2_[0-9a-f]{32}$/.test(k)) { setError('Paste your EDNA account key (starts with edna2_).'); return }
    setBusy(true); setError('')
    try {
      const res = await fetch(`${EDNA_MCP_URL}/login/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: info!.request_id, key: k }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Approval failed.')
      window.location.href = data.redirect
    } catch (e: any) {
      setError(e?.message || 'Approval failed. Try again.')
      setBusy(false)
    }
  }

  const deny = () => {
    try {
      const u = new URL(redirectUri)
      u.searchParams.set('error', 'access_denied')
      if (state) u.searchParams.set('state', state)
      window.location.href = u.toString()
    } catch { setError('Redirect address is invalid — you can simply close this tab.') }
  }

  const scopes = (info?.scope || scope).split(/[\s,]+/).filter(Boolean)

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07090f] p-6 text-slate-200">
      {/* ambient glows */}
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[400px] w-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className="relative w-full max-w-[400px]">
        <div className="rounded-[28px] bg-gradient-to-b from-indigo-400/40 via-slate-400/10 to-cyan-400/30 p-px shadow-[0_30px_80px_-20px_rgba(79,70,229,0.35)]">
          <div className="rounded-[27px] bg-[#0b0e17]/90 p-8 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <OpenOSMark />
              <div>
                <p className="text-[15px] font-semibold tracking-tight text-white">OpenOS</p>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">Passwordless login</p>
              </div>
            </div>

            {fatal ? (
              <div className="mt-8">
                <h1 className="text-lg font-semibold text-white">Link unavailable</h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{fatal}</p>
              </div>
            ) : !info ? (
              <div className="mt-10 flex flex-col items-center gap-4 py-6">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-700 border-t-cyan-400" />
                <p className="text-sm text-slate-500">Preparing secure login…</p>
              </div>
            ) : (
              <div className="mt-8">
                <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-white">
                  Sign in to <span className="bg-gradient-to-r from-indigo-300 to-cyan-300 bg-clip-text text-transparent">{info.client_name}</span>
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                  with your EDNA ID account. No password, no email — your human-verified identity is the login.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {scopes.map((s) => (
                    <span key={s} className="rounded-full border border-slate-700/80 bg-slate-800/40 px-3 py-1 text-[11px] font-medium tracking-wide text-slate-300">
                      {s === 'profile' ? 'EDNA ID profile' : s}
                    </span>
                  ))}
                </div>

                <label htmlFor="oak" className="mt-7 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  EDNA account key
                </label>
                <input
                  id="oak"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !busy) approve() }}
                  placeholder="edna2_…"
                  className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 font-mono text-[13px] tracking-wider text-cyan-100 placeholder:text-slate-600 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/20"
                />
                {error && <p className="mt-2.5 text-[13px] leading-snug text-rose-400">{error}</p>}

                <button
                  disabled={busy}
                  onClick={approve}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:from-indigo-400 hover:to-cyan-400 active:scale-[0.99] disabled:opacity-40"
                >
                  {busy ? 'Verifying…' : `Continue to ${info.client_name}`}
                </button>
                <button
                  disabled={busy}
                  onClick={deny}
                  className="mt-2.5 w-full rounded-2xl border border-slate-700/70 px-4 py-3 text-sm font-medium text-slate-400 transition hover:border-slate-600 hover:text-slate-300 disabled:opacity-40"
                >
                  Cancel
                </button>

                <div className="mt-7 border-t border-slate-800/80 pt-5 text-center">
                  <button
                    onClick={() => navigate(`/app?next=${encodeURIComponent(`/auth/authorize?${params.toString()}`)}#edna-login`)}
                    className="text-[13px] font-medium text-cyan-300/90 transition hover:text-cyan-200"
                  >
                    Use EDNA ID (handle + motion) instead →
                  </button>
                  <p className="mt-3 text-[11px] leading-relaxed text-slate-600">
                    No account yet?{' '}
                    <a href="/app#account" className="text-slate-400 underline decoration-slate-700 underline-offset-2 hover:text-slate-300">Create your EDNA ID</a>
                    {' '}— free, on your own device.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
        <p className="mt-6 text-center text-[11px] tracking-wide text-slate-600">
          Secured by EDNA human verification · openos.space
        </p>
      </div>
    </main>
  )
}

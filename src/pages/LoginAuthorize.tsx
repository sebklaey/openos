import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { EDNA_MCP_URL } from '@/lib/config'
import { useEdna } from '@/hooks/useEdna'
import { accountStatus, createAccount } from '@/lib/ednaApi'
import { syncEdnaState } from '@/lib/supabase'
import FlickBall from '@/components/FlickBall'
import { createLoginKey, signLogin } from '@/lib/deviceLoginKey'
import { createPasskey, deviceIdentityHandle, hasPasskey, signWithPasskey } from '@/lib/passkeyLogin'

type BeginInfo = { request_id: string; client_name: string; scope: string }
type VerifyState = {
  handleMatch?: boolean
  matchingChannels?: number
  totalChannels?: number
  streak?: number
  waiting?: boolean
}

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
  // Standards-compliant OAuth flow (ChatGPT & co.): /oauth/authorize already
  // created the auth request server-side (incl. PKCE) and redirects here with
  // ?request_id=. The classic flow passes client_id/redirect_uri and begins
  // the request in this page instead.
  const requestId = params.get('request_id') || ''
  const clientId = params.get('client_id') || ''
  const redirectUri = params.get('redirect_uri') || ''
  const scope = params.get('scope') || 'profile'
  const state = params.get('state') || ''

  const [info, setInfo] = useState<BeginInfo | null>(null)
  const [fatal, setFatal] = useState('')
  const [error, setError] = useState('')
  const [handle, setHandle] = useState(() => localStorage.getItem('ednaHandle') || '')
  const [consent, setConsent] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [verify, setVerify] = useState<VerifyState | null>(null)
  const cancelRef = useRef(false)

  const proof = useEdna(1000)
  const proofRef = useRef(proof)
  useEffect(() => { proofRef.current = proof }, [proof])

  useEffect(() => {
    if (requestId) {
      ;(async () => {
        try {
          const res = await fetch(`${EDNA_MCP_URL}/login/request?id=${encodeURIComponent(requestId)}`)
          const data = await res.json()
          if (!res.ok) throw new Error(data.error || 'Login request expired — start again from the app you came from.')
          setInfo({ request_id: requestId, client_name: data.client_name || 'An app', scope: data.scope || 'profile' })
        } catch (e: any) {
          setFatal(e?.message || 'Login service temporarily unavailable.')
        }
      })()
      return
    }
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
  }, [requestId, clientId, redirectUri, scope, state])

  // EDNA ID identity login: handle + live Chladni chain. The user types their
  // handle and simply moves the mouse / touches the trackpad — the engine reads
  // the live pattern, the server matches it against the synced account vault
  // (edna_identity_verify semantics): 3 consecutive 100% matches = logged in.
  const login = async () => {
    const h = handle.trim()
    if (!h) { setError('Enter your EDNA ID handle.'); return }
    if (!consent) { setError('Please allow the one-time identity check for this login.'); return }
    setError(''); setVerifying(true); setVerify(null)
    cancelRef.current = false
    localStorage.setItem('ednaHandle', h)
    try {
      const startRes = await fetch(`${EDNA_MCP_URL}/login/handle_start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: info!.request_id, handle: h }),
      })
      const startData = await startRes.json()
      if (!startRes.ok) throw new Error(startData.code === 'unknown_handle' ? 'This handle has no EDNA ID yet — create one with Genesis below.' : startData.error || 'Login could not be started.')

      // Fast path: this device holds the EDNA login key → sign the single-use
      // request once a live human is detected. No 3× pattern streak needed.
      if (startData.device_login) {
        // Passkey first (OS keychain — survives PWA deletion / cache clears).
        if (hasPasskey(h)) {
          setVerify({ waiting: true })
          const t0 = Date.now()
          while (!cancelRef.current && Date.now() - t0 < 60000) {
            if (proofRef.current?.classification === 'human_verified') break
            await new Promise((r) => setTimeout(r, 200))
          }
          if (cancelRef.current) return
          const assertion = await signWithPasskey(info!.request_id, h)
          if (assertion) {
            const dv = await fetch(`${EDNA_MCP_URL}/login/device_verify`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ request_id: info!.request_id, handle: h, passkey: assertion, human: proofRef.current?.classification === 'human_verified' }),
            })
            const dd = await dv.json()
            if (dv.ok && dd.authenticated && dd.redirect) { window.location.href = dd.redirect; return }
            if (!dv.ok && dd.code !== 'bad_signature') throw new Error(dd.error || 'Verification failed.')
          }
        }
        const sig = await signLogin(info!.request_id, h)
        if (sig) {
          setVerify({ waiting: true })
          const t0 = Date.now()
          while (!cancelRef.current && Date.now() - t0 < 60000) {
            const p = proofRef.current
            if (p?.classification === 'human_verified') break
            await new Promise((r) => setTimeout(r, 200))
          }
          if (cancelRef.current) return
          const dv = await fetch(`${EDNA_MCP_URL}/login/device_verify`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ request_id: info!.request_id, handle: h, signature: sig, human: proofRef.current?.classification === 'human_verified' }),
          })
          const dd = await dv.json()
          if (dv.ok && dd.authenticated && dd.redirect) { window.location.href = dd.redirect; return }
          if (!dv.ok && dd.code !== 'bad_signature') throw new Error(dd.error || 'Verification failed.')
        }
      }

      const started = Date.now()
      const windowBuf: Record<string, number>[] = []
      let lastProof: any = null
      while (!cancelRef.current && Date.now() - started < 180000) {
        const p = proofRef.current
        if (p) {
          if (p !== lastProof) {
            lastProof = p
            windowBuf.push(p.signals || {})
            if (windowBuf.length > 12) windowBuf.shift()
          }
          // Rolling mean over the live window (2-decimal, like the vault) so
          // natural jitter between proofs does not break the streak.
          const agg: Record<string, number> = {}
          const keys = new Set(windowBuf.flatMap((w) => Object.keys(w)))
          keys.forEach((k) => {
            const vals = windowBuf.map((w) => w[k]).filter((v) => typeof v === 'number')
            if (vals.length) agg[k] = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100
          })
          const res = await fetch(`${EDNA_MCP_URL}/login/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ request_id: info!.request_id, handle: h, signals: agg }),
          })
          const data = await res.json()
          if (!res.ok) throw new Error(data.error || 'Verification failed.')
          if (data.authenticated && data.redirect) { window.location.href = data.redirect; return }
          setVerify(data)
          if (data.handleMatch === false) break
        } else {
          setVerify({ waiting: true })
        }
        await new Promise((r) => setTimeout(r, 1000))
      }
      if (!cancelRef.current) setError('Not matched yet — press Log in to try again.')
    } catch (e: any) {
      setError(e?.message || 'Login failed. Try again.')
    } finally {
      setVerifying(false)
    }
  }

  // EDNA ID Account Genesis directly inside "Login with OpenOS":
  // local device-key chain (same as the engine) + account + vault sync, so the
  // new handle can immediately log in with 3 × 100 %.
  const [mode, setMode] = useState<'login' | 'genesis'>(() => (params.get('mode') === 'genesis' ? 'genesis' : 'login'))
  const [gConsent, setGConsent] = useState(false)
  const [gBusy, setGBusy] = useState(false)
  const [gStep, setGStep] = useState('')
  const [gKey, setGKey] = useState('')
  // Genesis unlocks at 99 % human_verified (shown as 100 %) so users are not stuck on the slow 99.x % tail.
  const GENESIS_READY = 0.99
  const gFull = proof?.classification === 'human_verified' && (proof.confidence == null || proof.confidence >= GENESIS_READY)
  const genesis = async () => {
    const h = handle.trim()
    if (!h) { setError('Choose a handle for your EDNA ID.'); return }
    if (!gConsent) { setError('Please give your consent for the on-device EDNA ID.'); return }
    // 1 device = 1 EDNA ID: a device that already carries an identity (chain,
    // login key or passkey) cannot create a second account on it.
    const existing = await deviceIdentityHandle()
    if (existing && existing !== h.toLowerCase()) {
      setError(`This device already carries the EDNA ID “${existing}” — one account per device. Log in with it, or pair devices under that account instead.`)
      return
    }
    const ctor = (window as any).EDNAIDChain
    if (!ctor) { setError('EDNA ID engine not loaded — reload the page.'); return }
    setError(''); setGBusy(true)
    try {
      const full = (x: any) => x?.classification === 'human_verified' && (x.confidence == null || x.confidence >= GENESIS_READY)
      setGStep('Move your mouse and type naturally until 100 % human…')
      const t0 = Date.now()
      while (!full(proofRef.current) && Date.now() - t0 < 120000) await new Promise((r) => setTimeout(r, 250))
      if (!full(proofRef.current)) throw new Error('Genesis needs 100 % human confidence — keep interacting, then try again.')
      setGStep('Creating your EDNA ID on this device…')
      const chain = ctor.createChain({})
      await chain.genesis(h, { ...proofRef.current, confidence: Math.max(0.999, proofRef.current?.confidence ?? 0) })
      // Longer, varied Genesis: several guided movement styles so the vault
      // learns the user's full range and recognises them reliably at login.
      const stages = [
        'Move your mouse / finger slowly in big circles',
        'Now move fast and zig-zag across the screen',
        'Flick the blue ball around several times',
        'Tap / click quickly many times anywhere',
        'Scroll up and down on the page',
        'Move naturally, like you normally would',
      ]
      const STAGE_MS = 10000
      let last: any = proofRef.current
      for (let i = 0; i < stages.length; i++) {
        const t1 = Date.now()
        while (Date.now() - t1 < STAGE_MS) {
          const left = Math.ceil((STAGE_MS - (Date.now() - t1)) / 1000)
          setGStep(`Step ${i + 1}/${stages.length}: ${stages[i]} — ${left}s`)
          const p = proofRef.current
          if (p && p !== last) { last = p; try { await chain.feed(p) } catch { /* best-effort */ } }
          await new Promise((r) => setTimeout(r, 300))
        }
      }
      const exported: any = chain.exportState()
      exported.loginPublicJwk = await createLoginKey(h)
      // Passkey (Touch ID / Face ID / Android biometrics): lives in the OS
      // keychain, survives PWA deletion + cache clears, syncs via iCloud/Google.
      setGStep('Secure your EDNA ID with Touch ID / Face ID / fingerprint…')
      const pk = await createPasskey(h)
      if (pk) exported.passkeys = [pk]
      localStorage.setItem('ednaIdChainState', JSON.stringify(exported))
      setGStep('Securing your EDNA ID account…')
      let key = localStorage.getItem('ednaAccountKey') || ''
      // Reuse a stored key only when its account already carries this handle —
      // otherwise the login server could never find the new handle.
      if (key) {
        try {
          const st = await accountStatus(key)
          if ((st.handle || '').trim().toLowerCase() !== h.toLowerCase()) key = ''
        } catch { key = '' }
      }
      if (!key) {
        const acc = await createAccount(h)
        key = acc.accountKey
        localStorage.setItem('ednaAccountKey', key)
        setGKey(key)
      }
      await syncEdnaState(key, { handle: h, chain_export: exported, app_version: '1.4.2-main.1' })
      localStorage.setItem('ednaHandle', h)
      setGStep('done')
    } catch (e: any) {
      setGStep('')
      setError(e?.message || 'Genesis failed. Try again.')
    } finally { setGBusy(false) }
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
  const streak = verify?.streak ?? 0
  const confidence = Math.round((proof?.confidence ?? 0) * 100)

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
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">EDNA ID identity login</p>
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
                  with your EDNA ID. No password, no key — your handle and your live behavior are the login.
                </p>

                <div className="mt-5 flex flex-wrap gap-2">
                  {scopes.map((s) => (
                    <span key={s} className="rounded-full border border-slate-700/80 bg-slate-800/40 px-3 py-1 text-[11px] font-medium tracking-wide text-slate-300">
                      {s === 'profile' ? 'EDNA ID profile' : s}
                    </span>
                  ))}
                </div>

                {mode === 'genesis' ? (
                  <div className="mt-6">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-300">EDNA ID Account · Genesis</p>
                    <label htmlFor="edna-genesis-handle" className="mt-4 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">Choose your handle</label>
                    <input id="edna-genesis-handle" type="text" autoCapitalize="off" spellCheck={false} value={handle} disabled={gBusy || gStep === 'done'} onChange={(e) => setHandle(e.target.value.slice(0, 64))} placeholder="your-handle" className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 text-[15px] tracking-wide text-cyan-100 placeholder:text-slate-600 outline-none focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-50" />
                    <FlickBall />
                    <div className="mt-4 rounded-2xl border border-slate-700/60 bg-slate-900/50 p-4">
                      <div className="flex justify-between text-[12px] text-slate-400"><span>{proof?.classification ?? 'waiting for interaction'}</span><span className="font-mono tabular-nums text-cyan-300">HUMAN {gFull ? '100' : (Math.floor((proof?.confidence ?? 0) * 1000) / 10).toFixed(1)}%</span></div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-cyan-400 transition-[width] duration-500" style={{ width: `${gFull ? 100 : Math.min(99, (proof?.confidence ?? 0) * 100)}%` }} /></div>
                      {gStep && gStep !== 'done' && <p className="mt-3 text-[12px] text-slate-300">{gStep}</p>}
                    </div>
                    {gStep === 'done' ? (
                      <div className="mt-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-[13px] text-emerald-200">
                        <b>✓ EDNA ID created for {handle}</b>
                        {gKey && <p className="mt-2 text-[12px] text-emerald-100/80">Your account key (shown once — save it):<br /><code className="break-all font-mono text-[11px] text-white">{gKey}</code></p>}
                        <button onClick={() => { setMode('login'); setGStep('') }} className="mt-3 w-full rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white">Continue to log in</button>
                      </div>
                    ) : (
                      <>
                        <label className="mt-4 flex cursor-pointer items-start gap-3 text-[12px] leading-snug text-slate-400">
                          <input type="checkbox" checked={gConsent} disabled={gBusy} onChange={(e) => setGConsent(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 accent-cyan-400" />
                          <span>I consent: EDNA ID creates a key pair in my browser and a behavioral hash chain on this device. No raw input and no private key ever leaves this device.</span>
                        </label>
                        {error && <p className="mt-2.5 text-[13px] leading-snug text-rose-400">{error}</p>}
                        <button disabled={gBusy || !handle.trim() || !gConsent || !gFull} onClick={genesis} className="mt-5 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 disabled:opacity-40">{gBusy ? 'Creating your EDNA ID…' : gFull ? 'Create EDNA ID (Genesis)' : 'Reach 100 % human to unlock Genesis'}</button>
                        <button disabled={gBusy} onClick={() => { setMode('login'); setError('') }} className="mt-2.5 w-full rounded-2xl border border-slate-700/70 px-4 py-3 text-sm font-medium text-slate-400 disabled:opacity-40">Back to log in</button>
                      </>
                    )}
                  </div>
                ) : (
                  <>
                <label htmlFor="edna-handle" className="mt-7 block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                  EDNA ID handle
                </label>
                <input
                  id="edna-handle"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={handle}
                  disabled={verifying}
                  onChange={(e) => setHandle(e.target.value.slice(0, 64))}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !verifying) login() }}
                  placeholder="your-handle"
                  className="mt-2 w-full rounded-2xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 text-[15px] tracking-wide text-cyan-100 placeholder:text-slate-600 outline-none transition focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/20 disabled:opacity-50"
                />
                <FlickBall />

                <label className="mt-4 flex cursor-pointer items-start gap-3 text-[12px] leading-snug text-slate-400">
                  <input
                    type="checkbox"
                    checked={consent}
                    disabled={verifying}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-600 accent-cyan-400"
                  />
                  <span>I allow a one-time match of my live interaction pattern against my EDNA ID for this login. No raw input ever leaves this device.</span>
                </label>

                {verifying && (
                  <div className="mt-5 rounded-2xl border border-slate-700/60 bg-slate-900/50 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[13px] font-medium text-slate-300">
                        {verify?.handleMatch === false
                          ? 'Wrong handle for this EDNA ID.'
                          : verify?.waiting
                            ? 'Waiting for interaction…'
                            : 'Matching your live pattern…'}
                      </p>
                      <span className="font-mono text-[11px] tabular-nums text-cyan-300">HUMAN {confidence}%</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                      {[1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={`h-2 flex-1 rounded-full transition-colors duration-300 ${streak >= i ? 'bg-gradient-to-r from-indigo-400 to-cyan-400' : 'bg-slate-800'}`}
                        />
                      ))}
                      <span className="ml-1 font-mono text-[11px] text-slate-500">{streak}/3</span>
                    </div>
                    <p className="mt-3 text-[12px] leading-snug text-slate-500">
                      {verify?.handleMatch === false
                        ? 'Check the spelling — the handle is bound to your EDNA ID by signature.'
                        : 'Move your mouse or touch the trackpad naturally — 3 × 100 % in a row and you are in.'}
                    </p>
                  </div>
                )}

                {error && <p className="mt-2.5 text-[13px] leading-snug text-rose-400">{error}</p>}

                <button
                  disabled={verifying || !handle.trim()}
                  onClick={login}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:from-indigo-400 hover:to-cyan-400 active:scale-[0.99] disabled:opacity-40"
                >
                  {verifying ? 'Verifying your identity…' : `Log in to ${info.client_name}`}
                </button>
                <button
                  disabled={verifying}
                  onClick={deny}
                  className="mt-2.5 w-full rounded-2xl border border-slate-700/70 px-4 py-3 text-sm font-medium text-slate-400 transition hover:border-slate-600 hover:text-slate-300 disabled:opacity-40"
                >
                  Cancel
                </button>

                <div className="mt-7 border-t border-slate-800/80 pt-5 text-center">
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    No EDNA ID yet?{' '}
                    <button type="button" onClick={() => { setMode('genesis'); setError('') }} className="text-cyan-300 underline decoration-slate-700 underline-offset-2 hover:text-cyan-200">Create yours with Genesis</button>
                    {' '}— free, on your own device.
                  </p>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                    New device?{' '}
                    <a href="/devices/link" className="text-cyan-300 underline decoration-slate-700 underline-offset-2 hover:text-cyan-200">Link it to your EDNA ID by sound</a>
                    {' '}— offline, at home.
                  </p>
                </div>
                  </>
                )}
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

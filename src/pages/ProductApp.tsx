import { openCookieSettings } from '@/components/CookieConsent'
import { useEffect, useRef, useState } from 'react'
import { getEdna, useEdna } from '@/hooks/useEdna'
import { EDNA_MCP_URL, LICENSE_TIERS, formatEuro } from '@/lib/config'
import { accountLedger, accountStatus, createAccount, createCheckout, mcpCall, oauthSession, paymentResult, serviceStatus } from '@/lib/ednaApi'
import { supabase } from '@/integrations/supabase/client'
import { oauthReturnPath } from '@/lib/oauth-return-path'
import { isSupabaseConfigured, syncEdnaState } from '@/lib/supabase'
import MeshBackground from '@/components/MeshBackground'

const SIGNAL_LABELS: Array<[string, string]> = [
  ['timingDistribution', 'Timing'], ['timingEntropy', 'Entropy'], ['autocorrelation', 'Autocorr'],
  ['naturalDrift', 'Drift'], ['pathCurvature', 'Curvature'], ['speedVariation', 'Speed'],
  ['scrollBehavior', 'Scroll'], ['deviceMotion', 'Motion'], ['contactArea', 'Contact'],
  ['clickDuration', 'Click'], ['readingPauses', 'Reading'], ['interactionMap', 'Map'],
  ['motionCharacter', 'Character'], ['corrections', 'Corrections'], ['typingBursts', 'Bursts'],
  ['eventRate', 'Event Rate'],
]

const LICENSE_NAMES: Record<string, string> = {
  pro: 'Professional', business: 'Business', resale: 'Enterprise Resale',
}

const CARD = 'rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]'
const LABEL = 'block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500'
const INPUT = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
const BTN_PRIMARY = 'rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40'
const BTN_SECONDARY = 'rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'
const PRE = 'mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200/80'

function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error instanceof Error ? error.message : String(error)}</p>
}

export default function ProductApp() {
  const proof = useEdna(500)
  const engine = getEdna() as any
  const [accountKey, setAccountKey] = useState(() => localStorage.getItem('ednaAccountKey') || '')
  const [newKey, setNewKey] = useState('')
  const [handle, setHandle] = useState(localStorage.getItem('ednaHandle') || 'demo-user')
  const [status, setStatus] = useState<any | null>(null)
  const [ledger, setLedger] = useState<Array<any>>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [info, setInfo] = useState('')
  const [quantity, setQuantity] = useState(100)
  const [tier, setTier] = useState('pro')
  const [sessionId, setSessionId] = useState(() => localStorage.getItem('ednaSessionId') || crypto.randomUUID().replace(/-/g, '').slice(0, 12))
  const [mcpTool, setMcpTool] = useState('edna.get_live_brief')
  const [mcpResult, setMcpResult] = useState<any | null>(null)
  const [chainStatus, setChainStatus] = useState<any | null>(null)
  const [chainResult, setChainResult] = useState<any | null>(null)
  const chainRef = useRef<any | null>(null)
  const [enroll, setEnroll] = useState<any | null>(null)
  const [verifyResult, setVerifyResult] = useState<any | null>(null)
  const [lastSync, setLastSync] = useState<any | null>(null)
  const [operationalStatus, setOperationalStatus] = useState('Checking service')

  const oauthNext = (() => {
    const raw = new URLSearchParams(window.location.search).get('next')
    const p = raw ? oauthReturnPath(raw) : '/'
    return p.startsWith('/.lovable/oauth/consent') ? p : null
  })()

  useEffect(() => {
    serviceStatus().then(result => setOperationalStatus(result.status.replaceAll('_', ' '))).catch(() => setOperationalStatus('Service temporarily unavailable'))
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get('checkout') === 'cancelled') { setInfo('Checkout cancelled. No activation was requested.'); return }
    const session = params.get('session_id')
    if (params.get('checkout') !== 'success' || !session) return
    if (!accountKey) { setInfo('Add the account key used for this purchase to check activation.'); return }
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0
    const check = async () => {
      try {
        const result = await paymentResult(accountKey, session)
        if (cancelled) return
        setInfo(result.message)
        if (result.status === 'activated') setStatus(await accountStatus(accountKey))
        else if (result.status === 'pending' && ++attempts < 12) timer = setTimeout(check, 5000)
      } catch { if (!cancelled) setInfo('Payment verification is temporarily unavailable. Activation retries automatically; do not pay again.') }
    }
    void check()
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
  }, [accountKey])

  useEffect(() => { localStorage.setItem('ednaSessionId', sessionId) }, [sessionId])
  useEffect(() => { localStorage.setItem('ednaHandle', handle) }, [handle])
  useEffect(() => {
    if (!accountKey) return
    accountStatus(accountKey).then(setStatus).catch(setError)
  }, [accountKey])

  const saveAccountKey = (key: string) => {
    const clean = key.trim()
    setAccountKey(clean)
    if (clean) localStorage.setItem('ednaAccountKey', clean)
    else localStorage.removeItem('ednaAccountKey')
  }

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label); setError(null); setInfo('')
    try { await fn() } catch (e) { setError(e) } finally { setBusy('') }
  }

  const refreshStatus = () => run('refresh-account', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    setStatus(await accountStatus(accountKey))
  })

  const create = () => run('create-account', async () => {
    const out = await createAccount(handle)
    saveAccountKey(out.accountKey)
    setNewKey(out.accountKey)
    setStatus(await accountStatus(out.accountKey))
    setInfo('Account created. Save the account key now — it is shown only once.')
  })

  const loadLedger = () => run('load-ledger', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    const out = await accountLedger(accountKey)
    setLedger(out.entries)
    setInfo(`Ledger verified: ${out.chain?.ok === true ? 'ok' : 'not ok'} · head ${out.chain?.head || ''}`)
  })

  const buy = (payload: { kind: 'credits'; quantity: number } | { kind: 'license'; tier: string }) => run('checkout', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    const out = await createCheckout(accountKey, payload)
    const destination = out.url ? new URL(out.url) : null
    if (!destination || destination.protocol !== 'https:' || !['checkout.stripe.com', 'checkout.openos.space'].includes(destination.hostname)) throw new Error('Checkout did not return a trusted Stripe URL.')
    window.location.href = out.url
  })

  const submitProof = () => run('submit-proof', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    const current = engine.getHumanProof() as any
    const context = typeof engine.getHumanContext === 'function' ? (engine as any).getHumanContext() : undefined
    const process = typeof engine.getWritingProcess === 'function' ? (engine as any).getWritingProcess() : undefined
    setMcpResult(await mcpCall(accountKey, sessionId, 'edna.submit_proof', {
      confidence: current.confidence,
      classification: current.classification,
      signals: current.signals,
      hashPattern: current.hashPattern,
      context,
      process,
      consent: { granted: true, scope: { mcp: true }, at: new Date().toISOString() },
    }))
    setStatus(await accountStatus(accountKey))
  })

  const callTool = () => run('mcp-call', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    setMcpResult(await mcpCall(accountKey, sessionId, mcpTool, {}))
    setStatus(await accountStatus(accountKey))
  })

  const CHAIN_KEY = 'ednaIdChainState'
  const updateChain = async () => {
    if (!chainRef.current) { setChainStatus(null); setEnroll(null); return }
    setChainStatus({ ...chainRef.current.status(), identityConfidence: chainRef.current.identityConfidence?.() })
    try { localStorage.setItem(CHAIN_KEY, JSON.stringify(chainRef.current.exportState())) } catch { /* not initialized */ }
    setEnroll(chainRef.current.enrollStatus ? chainRef.current.enrollStatus() : null)
  }

  // restore the locally saved EDNA ID chain after a reload
  useEffect(() => {
    let tries = 0
    const t = setInterval(async () => {
      const ctor = (window as any).EDNAIDChain
      const raw = localStorage.getItem(CHAIN_KEY)
      if (chainRef.current || !raw || ++tries > 240) return clearInterval(t)
      if (!ctor) return
      clearInterval(t)
      try {
        const chain = ctor.createChain({})
        await chain.importState(JSON.parse(raw))
        chainRef.current = chain
        await updateChain()
      } catch { /* corrupted state stays ignored */ }
    }, 250)
    return () => clearInterval(t)
  }, [])

  // live identity-enrollment progress while a chain exists (building → sealed)
  useEffect(() => {
    if (!chainRef.current) return
    const timer = setInterval(() => {
      if (chainRef.current?.enrollStatus) setEnroll(chainRef.current.enrollStatus())
    }, 1000)
    return () => clearInterval(timer)
  }, [chainStatus?.ednaId, chainStatus?.identityBlock])

  const genesis = () => run('edna-id-genesis', async () => {
    if (!proof) throw new Error('Interact with the page first so EDNA has a proof.')
    const chainCtor = (window as any).EDNAIDChain
    if (!chainCtor) throw new Error('EDNA ID chain script is not loaded.')
    const full = (x: any) => x?.classification === 'human_verified' && (x.confidence == null || x.confidence >= 0.999 - 1e-9)
    const started = Date.now()
    while (!full(proofRef.current) && Date.now() - started < 60000) await new Promise((r) => setTimeout(r, 250))
    const p = proofRef.current
    if (!full(p)) throw new Error('Genesis needs 100% human confidence — keep moving the mouse and typing naturally, then press Genesis again.')
    const chain = chainCtor.createChain({})
    const out = await chain.genesis(handle, p)
    chainRef.current = chain
    setChainResult(out)
    await updateChain()
  })

  const feedChain = () => run('edna-id-feed', async () => {
    if (!chainRef.current) throw new Error('Create the EDNA ID chain first.')
    if (!proof) throw new Error('No local proof available yet.')
    setChainResult(await chainRef.current.feed(proof))
    await updateChain()
  })

  const verifyResume = () => run('edna-id-resume', async () => {
    if (!chainRef.current) throw new Error('Create the EDNA ID chain first.')
    if (!proof) throw new Error('No local proof available yet.')
    setChainResult(await chainRef.current.verifyResume(proof.signals || {}))
    await updateChain()
  })

  const verifyIntegrity = () => run('edna-id-integrity', async () => {
    if (!chainRef.current) throw new Error('Create the EDNA ID chain first.')
    setChainResult(await chainRef.current.verifyIntegrity(false))
  })

  const revokeChain = () => run('edna-id-revoke', async () => {
    if (!chainRef.current) throw new Error('Create the EDNA ID chain first.')
    setChainResult(chainRef.current.revokeAll())
    chainRef.current = null
    localStorage.removeItem(CHAIN_KEY)
    setChainStatus(null)
    setEnroll(null)
    setVerifyResult(null)
  })

  const [loggingIn, setLoggingIn] = useState(false)
  const [genesisConsent, setGenesisConsent] = useState(false)
  const [loginConsent, setLoginConsent] = useState(false)
  const proofRef = useRef(proof)
  useEffect(() => { proofRef.current = proof }, [proof])
  const loginCancel = useRef(false)
  const identityLogin = () => run('edna-id-login', async () => {
    const h = handle.trim()
    if (!h) throw new Error('Enter your handle first.')
    loginCancel.current = false
    setLoggingIn(true)
    setVerifyResult(null)
    try {
      const started = Date.now()
      let out: any = null
      const windowBuf: Record<string, number>[] = []
      let lastProof: any = null
      while (!loginCancel.current && Date.now() - started < 180000) {
        const p = proofRef.current
        if (!chainRef.current && p?.classification === 'human_verified' && (p.confidence == null || p.confidence >= 0.999 - 1e-9)) {
          const ctor = (window as any).EDNAIDChain
          if (!ctor) throw new Error('EDNA ID engine not loaded — reload the page.')
          const chain = ctor.createChain({})
          await chain.genesis(h, p)
          chainRef.current = chain
          await updateChain()
        }
        if (chainRef.current && p) {
          if (p !== lastProof) {
            lastProof = p
            try { await chainRef.current.feed(p) } catch { /* feed is best-effort */ }
            windowBuf.push(p.signals || {})
            if (windowBuf.length > 12) windowBuf.shift()
          }
          // Aggregated live window (rolling mean, 2-decimal like the vault) so natural
          // jitter between single proofs does not reset the match streak.
          const agg: Record<string, number> = {}
          const keys = new Set(windowBuf.flatMap((w) => Object.keys(w)))
          keys.forEach((k) => {
            const vals = windowBuf.map((w) => w[k]).filter((v) => typeof v === 'number')
            if (vals.length) agg[k] = Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100
          })
          out = await chainRef.current.verifyIdentity(h, agg)
          setVerifyResult(out)
          if (out?.err || out?.authenticated || out?.handleMatch === false) break
        } else {
          setVerifyResult({ waiting: true, confidence: p?.confidence ?? 0 })
        }
        await new Promise((r) => setTimeout(r, 1000))
      }
      if (out && !out.authenticated && !out.err && out.handleMatch !== false && !loginCancel.current) setVerifyResult({ ...out, timeout: true })
      setChainResult(out)
      await updateChain()
      if (out?.authenticated && oauthNext) {
        const key = localStorage.getItem('ednaAccountKey') || accountKey
        if (!key) throw new Error('Logged in — add your EDNA account key below to finish connecting your AI app.')
        const s = await oauthSession(key)
        const { error } = await supabase.auth.verifyOtp({ token_hash: s.tokenHash, type: 'magiclink' })
        if (error) throw new Error('Connecting your AI app failed. Try again.')
        window.location.href = oauthNext
      }
    } finally { setLoggingIn(false) }
  })

  const syncSupabase = () => run('supabase-sync', async () => {
    if (!accountKey) throw new Error('Add your account key first — it is the only login you need.')
    const out = await syncEdnaState(accountKey, {
      account_id: status?.accountId || null,
      handle,
      session_id: sessionId,
      proof: proof ? { confidence: proof.confidence, classification: proof.classification, event_count: proof.eventCount } : null,
      chain_export: chainRef.current && typeof chainRef.current.exportState === 'function' ? chainRef.current.exportState() : null,
      ledger_head: status?.ledgerHead || null,
      app_version: '1.4.2-main.1',
    })
    setLastSync(out)
    setInfo(`Supabase sync stored for account ${String(out.account_id || '').slice(0, 16)}… at ${out.synced_at || ''}`)
  })

  const confidence = Math.round((proof?.confidence ?? 0) * 1000) / 10
  const activeTier = status?.activeLicense?.tier as string | undefined
  const signals = proof?.signals ?? {}
  const human = proof?.classification === 'human_verified'

  return (
    <main className="min-h-dvh bg-[#f7f9fc] text-slate-900 antialiased">
      <MeshBackground />
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(180deg,rgba(247,249,252,0)_0%,rgba(247,249,252,0.6)_100%)]" />

      <div className="relative">
        {/* ── Top-Navigation ─────────────────────────────────────── */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5 md:px-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-display text-sm font-bold text-white">E</span>
              <div className="leading-tight">
                <p className="font-display text-[15px] font-bold tracking-tight">EDNA</p>
                <p className="text-[11px] font-medium text-slate-500">Human Sensoric for AI</p>
              </div>
            </div>
            <nav className="hidden items-center gap-5 text-sm font-medium text-slate-600 md:flex">
              <a href="#sensor" className="transition hover:text-blue-700">Sensoric Engine</a>
              <a href="#identity" className="transition hover:text-blue-700">EDNA ID</a>
              <a href="#account" className="transition hover:text-blue-700">Account &amp; Billing</a>
              <a href="#backend" className="transition hover:text-blue-700">Backend</a>
            </nav>
            <div className="ml-auto flex min-w-0 flex-nowrap items-center gap-2">
              <span className="hidden min-w-0 max-w-[16rem] truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 lg:inline-block">
                MCP · {EDNA_MCP_URL.replace('https://', '')}
              </span>
              <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums ${human ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${human ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                HUMAN <span className="inline-block w-[5ch] text-right">{confidence}%</span>
              </span>
              <a href="/" className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Overview</a>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-5 pb-16 md:px-8">
          {/* ── Hero ─────────────────────────────────────────────── */}
          <section className="border-b border-slate-200/80 pb-10 pt-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-700">EDNA Product Console</p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 md:text-5xl">
              Human Sensoric · EDNA ID · Billing
            </h1>
            <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-slate-600">
              EDNA runs locally in your browser. Accounts, payment confirmation and encrypted state are managed by Lovable Cloud.
              Raw biometric data never leaves this device.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-x-8 gap-y-3 text-sm tabular-nums sm:grid-cols-4">
              <div><p className="text-slate-500">Classification</p><p className="font-semibold text-slate-900">{proof?.classification || 'gathering_data'}</p></div>
              <div><p className="text-slate-500">Local events</p><p className="font-semibold text-slate-900">{proof?.eventCount ?? 0}</p></div>
              <div><p className="text-slate-500">Elapsed</p><p className="font-semibold text-slate-900">{Math.round((proof?.elapsed ?? 0) * 10) / 10}s</p></div>
              <div><p className="text-slate-500">Credit balance</p><p className="font-semibold text-slate-900">{status?.balance ?? '—'}</p></div>
            </div>
          </section>

          {Boolean(info || error) && <div className="mt-6 space-y-3">{info && <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{info}</p>}<ErrorText error={error} /></div>}
          <p aria-live="polite" className="mt-4 h-4 truncate text-xs font-semibold uppercase tracking-[0.18em] text-blue-700">{busy ? `Running · ${busy}` : ''}</p>
          <div role="status" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4 text-sm text-muted-foreground">
            <span>Service · {operationalStatus}</span>
            <a className="text-primary underline underline-offset-4" href="/operations.md" target="_blank" rel="noopener noreferrer">Support &amp; security</a>
          </div>

          {/* ── Sensoric Engine + EDNA ID ────────────────────────── */}
          <section id="sensor" className="mt-10 grid scroll-mt-24 gap-6 lg:grid-cols-3">
            <div className={`${CARD} lg:col-span-2`}>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">EDNA-1 · Enhanced Detection &amp; Neural Analysis</p>
                  <h2 className="mt-2 text-2xl font-bold tracking-tight">Behavioral sensor stream</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    16 local signal channels · session <span className="font-mono text-blue-700">{sessionId}</span>
                  </p>
                </div>
                <label className="w-full md:w-64">
                  <span className={LABEL}>MCP session id</span>
                  <input value={sessionId} onChange={(e) => setSessionId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))} className={INPUT} aria-label="MCP session id" />
                </label>
              </div>

              <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {SIGNAL_LABELS.map(([key, label]) => {
                  const value = signals[key]
                  const pct = typeof value === 'number' ? Math.round(value * 100) : 0
                  return (
                    <div key={key} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
                        <span className="truncate">{label}</span><span className="tabular-nums">{typeof value === 'number' ? `${pct}%` : '··'}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                        <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500 transition-[width] duration-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="mt-7 flex flex-col gap-3 md:flex-row">
                <button onClick={() => void submitProof()} className={`${BTN_PRIMARY} md:flex-1`}>Submit proof to MCP</button>
                <button onClick={() => void callTool()} className={`${BTN_SECONDARY} md:flex-1`}>Call MCP tool</button>
                <select value={mcpTool} onChange={(e) => setMcpTool(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10">
                  <option value="edna.get_live_brief">edna.get_live_brief</option>
                  <option value="edna.get_human_context">edna.get_human_context</option>
                  <option value="edna.get_response_guidance">edna.get_response_guidance</option>
                  <option value="edna.get_writing_process">edna.get_writing_process</option>
                  <option value="edna.get_verification_info">edna.get_verification_info</option>
                  <option value="edna_identity_create">edna_identity_create</option>
                  <option value="edna_identity_verify">edna_identity_verify</option>
                </select>
              </div>

              <div className="mt-6">
                <p className={LABEL}>MCP result</p>
                <pre className={PRE}>{mcpResult ? JSON.stringify(mcpResult, null, 2) : 'No MCP result yet. Add an account key, submit a proof, then call a tool.'}</pre>
              </div>
            </div>

            <div id="identity" className={`${CARD} scroll-mt-24 border-t-4 border-t-violet-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-700">EDNA ID · Genesis account</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">Create your EDNA ID</h2>
              {(() => {
                const pct = Math.round((proof?.confidence ?? 0) * 1000) / 10
                const full = human && (proof?.confidence ?? 0) >= 0.999 - 1e-9
                const msg = !proof ? 'waiting for interaction — move mouse and type' : full ? 'human verified — ready for Genesis' : human ? 'human pattern detected — raising confidence, keep interacting' : 'analysing interaction — keep interacting'
                return (
                  <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold ${full ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-cyan-200 bg-cyan-50 text-cyan-700'}`}><span className={`h-2.5 w-2.5 rounded-full ${full ? 'bg-emerald-500' : 'bg-cyan-600'}`} />{msg}</span>
                      <span className="font-mono text-sm text-slate-600 tabular-nums">{proof?.classification ?? 'no_proof'} · {pct.toFixed(1)}%</span>
                    </div>
                    <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-slate-200">
                      <div className="h-full rounded-full bg-gradient-to-r from-blue-700 to-violet-600 transition-[width] duration-500" style={{ width: `${Math.min(100, pct)}%` }} />
                      <div className="absolute inset-y-0 right-[0.1%] w-0.5 bg-orange-500" />
                    </div>
                    <p className="mt-3 text-sm text-slate-500">{human ? 'The engine already classifies you as human — confidence is building toward the 99.9% full-verification mark (orange line). Keep interacting organically.' : 'Move your mouse and type naturally so the engine can classify you.'}</p>
                  </div>
                )
              })()}
              <label className="mt-5 flex items-start gap-3 text-sm leading-relaxed text-slate-700">
                <input type="checkbox" checked={genesisConsent} onChange={(e) => setGenesisConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300" />
                <span><b>Explicit consent.</b> I understand that EDNA ID generates a cryptographic key pair in my browser, observes my interaction locally, and builds a behavioral hash chain that is stored <b>only on this device</b>. No raw behavioral data and no private key ever leaves this device. I can inspect every chain event below and destroy everything with <i>Revoke</i> at any time.</span>
              </label>
              <div className="mt-4 flex flex-wrap gap-3">
                <input id="edna-handle" aria-label="Handle" placeholder="Choose a handle (e.g. satoshi)" value={handle} onChange={(e) => setHandle(e.target.value.slice(0, 64))} className={`${INPUT.replace("mt-2 w-full ", "")} min-w-0 flex-1`} />
                <button onClick={() => void genesis()} disabled={!genesisConsent || !handle.trim() || !proof || proof.classification !== 'human_verified'} className={`${BTN_PRIMARY} bg-gradient-to-r from-blue-600 to-violet-600 disabled:cursor-not-allowed disabled:opacity-50`}>Create EDNA ID (Genesis)</button>
                <button onClick={() => void revokeChain()} className={`${BTN_SECONDARY} border-slate-300 text-blue-700 hover:bg-blue-50`}>Reset demo</button>
              </div>
              <p className="mt-3 text-sm text-slate-500">The handle is bound to the device key by a signature (a <i>handle commit</i>) — it is never sent anywhere and never stored in plaintext in the chain.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button onClick={() => void feedChain()} className={`${BTN_SECONDARY} border-violet-200 text-violet-700 hover:bg-violet-50`}>Feed proof</button>
                <button onClick={() => void verifyResume()} className={`${BTN_SECONDARY} border-blue-200 text-blue-700 hover:bg-blue-50`}>Verify resume</button>
                <button onClick={() => void verifyIntegrity()} className={`${BTN_SECONDARY} border-cyan-200 text-cyan-700 hover:bg-cyan-50`}>Integrity</button>
              </div>

              <div id="edna-login" className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/50 p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-violet-700">EDNA ID Account · Login</p>
                {oauthNext && <p className="mt-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 ring-1 ring-blue-200">Your AI app wants to connect to OpenOS. Log in with your EDNA ID handle — after 3 × 100 % you continue automatically to approve the connection.</p>}
                <p className="mt-2 text-sm leading-relaxed text-slate-600">Enter your handle and click <b>Log in</b>. Then simply move your mouse and type naturally — EDNA matches your live pattern and logs you in automatically after <b>3 × 100 %</b> in a row.</p>
                {(() => {
                  const authed = !!(enroll?.authenticated || verifyResult?.authenticated)
                  const streak = Math.min(3, verifyResult?.streak ?? 0)
                  const matchPct = Math.round((verifyResult?.match ?? 0) * 100)
                  const waiting = verifyResult?.waiting
                  return (
                    <div className="mt-4">
                      <div className="flex gap-3">
                        <input id="edna-login-handle" aria-label="EDNA ID handle" placeholder="EDNA ID handle" value={handle} disabled={loggingIn} onChange={(e) => setHandle(e.target.value.slice(0, 64))} onKeyDown={(e) => { if (e.key === 'Enter' && loginConsent && handle.trim() && !loggingIn && !authed) void identityLogin() }} className={`${INPUT.replace("mt-2 w-full ", "")} min-w-0 flex-1`} />
                        {!loggingIn ? (
                          <button onClick={() => void identityLogin()} disabled={!handle.trim() || authed || !loginConsent} className={`${BTN_PRIMARY} bg-gradient-to-r from-blue-600 to-violet-600 disabled:cursor-not-allowed disabled:opacity-50`}>{authed ? 'Logged in ✓' : 'Log in'}</button>
                        ) : (
                          <button onClick={() => { loginCancel.current = true }} className={`${BTN_SECONDARY} border-slate-200 text-slate-600`}>Cancel</button>
                        )}
                      </div>
                      <label className="mt-3 flex items-center gap-3 text-sm text-slate-600">
                        <input type="checkbox" checked={loginConsent} onChange={(e) => setLoginConsent(e.target.checked)} className="h-5 w-5 rounded border-slate-300" />
                        I consent to on-device EDNA processing (keys and chain stay on this device).
                      </label>
                      {(loggingIn || verifyResult) && !authed && (
                        <div className="mt-4">
                          <p className="text-sm font-semibold text-slate-800">{waiting ? 'Move your mouse and type naturally…' : verifyResult?.handleMatch === false ? 'Wrong handle for this EDNA ID.' : verifyResult?.err ? verifyResult.err : verifyResult?.timeout ? 'Not matched yet — press Log in to try again.' : 'Keep moving mouse and keyboard — matching your pattern…'}</p>
                          <div className="mt-3 flex items-center gap-2">
                            {[0, 1, 2].map((i) => (
                              <span key={i} className={`flex h-9 flex-1 items-center justify-center rounded-lg text-xs font-bold transition-all duration-500 ${i < streak ? 'bg-emerald-500 text-white scale-100' : i === streak && loggingIn ? 'animate-pulse bg-violet-100 text-violet-700' : 'bg-slate-100 text-slate-400'}`}>{i < streak ? '100 % ✓' : `Match ${i + 1}`}</span>
                            ))}
                          </div>
                          <div className="mt-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
                            <span>{waiting ? 'Human signal' : 'Live pattern match'}</span>
                            <span className="tabular-nums">{waiting ? `${Math.round((verifyResult?.confidence ?? 0) * 100)} %` : `${matchPct} % · ${verifyResult?.matchingChannels ?? 0}/${verifyResult?.totalChannels ?? 0} ch`}</span>
                          </div>
                          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-200"><div className={`h-full rounded-full transition-[width] duration-500 ${matchPct === 100 ? 'bg-emerald-500' : 'bg-gradient-to-r from-violet-500 to-blue-500'}`} style={{ width: `${waiting ? Math.round((verifyResult?.confidence ?? 0) * 100) : matchPct}%` }} /></div>
                        </div>
                      )}
                      {authed && (
                        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                          <b>✓ Logged in as {handle}</b>
                          <span className="mt-1 block text-xs">3 × 100 % pattern match · {enroll?.identityLogins ?? 0} login{(enroll?.identityLogins ?? 0) === 1 ? '' : 's'} sealed into the chain</span>
                        </div>
                      )}
                    </div>
                  )
                })()}
              </div>
              <div className="mt-6">
                <p className={LABEL}>Chain status</p>
                <pre className={`${PRE} bg-violet-50/60 text-violet-900 ring-violet-200/70`}>{chainStatus ? JSON.stringify(chainStatus, null, 2) : chainResult ? JSON.stringify(chainResult, null, 2) : 'No local EDNA ID chain yet. Reach HUMAN VERIFIED, then run Genesis.'}</pre>
              </div>
            </div>
          </section>

          {/* ── Account · Billing · Backend ──────────────────────── */}
          <section id="account" className="mt-6 grid scroll-mt-24 gap-6 lg:grid-cols-3">
            <div className={`${CARD} border-t-4 border-t-blue-600`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-blue-700">Account · Credits · Stripe</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">Customer account</h2>
              <p className="mt-2 text-sm text-slate-600">The account key is your login. It is shown once and cannot be recovered.</p>
              <label className="mt-5 block" htmlFor="account-key">
                <span className={LABEL}>Account key</span>
                <input id="account-key" value={accountKey} onChange={(e) => saveAccountKey(e.target.value)} className={INPUT} placeholder="edna2_…" />
              </label>
              {newKey && <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 font-mono text-xs text-amber-900"><span className="font-bold">SAVE NOW</span><br /><span className="break-all">{newKey}</span></div>}
              <div className="mt-5 grid grid-cols-2 gap-2">
                <button onClick={() => void create()} className={BTN_PRIMARY}>Create</button>
                <button onClick={() => void refreshStatus()} className={BTN_SECONDARY}>Login / refresh</button>
                <button onClick={() => void loadLedger()} className={BTN_SECONDARY}>Ledger</button>
                <button onClick={() => { saveAccountKey(''); setStatus(null); setLedger([]); }} className={BTN_SECONDARY}>Clear</button>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80"><span className="text-xs font-medium text-slate-500">Balance</span><b className="mt-1 block text-2xl font-bold tracking-tight">{status?.balance ?? '—'}</b></div>
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80"><span className="text-xs font-medium text-slate-500">Usage</span><b className="mt-1 block text-2xl font-bold tracking-tight">{status?.usageCount ?? '—'}</b></div>
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80"><span className="text-xs font-medium text-slate-500">Ledger</span><b className="mt-1 block truncate font-mono text-sm">{status?.ledgerHead || '—'}</b></div>
                <div className="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/80"><span className="text-xs font-medium text-slate-500">License</span><b className="mt-1 block text-lg font-bold">{activeTier ? LICENSE_NAMES[activeTier] : 'None'}</b></div>
              </div>
              <div className="mt-6">
                <p className={LABEL}>Ledger head</p>
                <pre className={PRE}>{ledger.length ? JSON.stringify(ledger.slice(-8), null, 2) : status ? JSON.stringify(status, null, 2) : 'Not logged in.'}</pre>
              </div>
            </div>

            <div className={`${CARD} border-t-4 border-t-sky-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700">Stripe checkout</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">Credits &amp; annual licenses</h2>
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <p className="text-sm text-slate-700">Usage credit: <b>{formatEuro(1)}</b> / MCP tool call · minimum pack 100</p>
                <div className="mt-4 flex gap-2">
                  <input type="number" min={100} max={1000000} value={quantity} onChange={(e) => setQuantity(Math.max(100, Math.min(1000000, Number(e.target.value) || 100)))} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
                  <button onClick={() => void buy({ kind: 'credits', quantity })} className={`${BTN_PRIMARY} whitespace-nowrap`}>Buy</button>
                </div>
              </div>
              <div className="mt-5 space-y-3">
                {LICENSE_TIERS.map((l) => (
                  <div key={l.tier} className={`rounded-xl border p-4 transition ${tier === l.tier ? 'border-violet-300 bg-violet-50/70' : 'border-slate-200 bg-slate-50/40'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div><h3 className="font-bold tracking-tight">{l.name}</h3><p className="mt-1 text-xs leading-relaxed text-slate-600">{l.scope}</p></div>
                      <b className="text-right text-slate-900">{formatEuro(l.priceCents)}<span className="block text-xs font-medium text-slate-500">/year</span></b>
                    </div>
                    <button onClick={() => { setTier(l.tier); void buy({ kind: 'license', tier: l.tier }) }} className="mt-4 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-700">Buy via Stripe</button>
                  </div>
                ))}
              </div>
            </div>

            <div id="backend" className={`${CARD} scroll-mt-24 border-t-4 border-t-emerald-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Supabase backend</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">Encrypted state sync</h2>
              <p className="mt-2 text-sm text-slate-600">
                Status: <b className={isSupabaseConfigured() ? 'text-emerald-700' : 'text-amber-700'}>{isSupabaseConfigured() ? 'configured' : 'not configured'}</b>
              </p>
              <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs leading-relaxed text-slate-600">
                No separate Supabase login — your EDNA account key is the single credential for the entire
                account. Sync stores app state and encrypted chain snapshots server-side.
              </p>
              <div className="mt-4">
                <button onClick={() => void syncSupabase()} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Sync to Supabase</button>
              </div>
              <div className="mt-5">
                <p className={LABEL}>Sync status</p>
                <pre className={`${PRE} bg-emerald-50/60 text-emerald-900 ring-emerald-200/70`}>{lastSync ? JSON.stringify(lastSync, null, 2) : accountKey ? 'Account linked via key. Press Sync to store state.' : 'Add your account key to enable sync.'}</pre>
              </div>
              <p className="mt-5 text-xs leading-relaxed text-slate-500">Payment confirmation and license activation are processed automatically by Lovable Cloud.</p>
            </div>
          </section>

          {/* ── Footer ───────────────────────────────────────────── */}
          <footer className="mt-14 flex flex-col gap-3 border-t border-slate-200/80 pt-8 text-sm text-slate-500 md:flex-row md:items-center md:justify-between">
            <p>© 2026 <a href="https://sebklaey.com" target="_blank" rel="noopener noreferrer" className="hover:underline">SEBKLAEY©</a> Agency - EDNA Engine · All biometric processing happens on-device. Only quantized, non-identifying signals are transmitted with explicit consent. <button type="button" onClick={openCookieSettings} className="underline">Cookie settings</button></p>
          </footer>
        </div>
      </div>
    </main>
  )
}

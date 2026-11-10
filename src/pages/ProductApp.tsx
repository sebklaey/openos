import { useEffect, useRef, useState } from 'react'
import { getEdna, useEdna } from '@/hooks/useEdna'
import { EDNA_MCP_URL, LICENSE_CONTACT, LICENSE_TIERS, formatEuro } from '@/lib/config'
import { accountLedger, accountStatus, createAccount, createCheckout, mcpCall } from '@/lib/ednaApi'
import { isSupabaseConfigured, signIn, signUp, syncEdnaState } from '@/lib/supabase'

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

function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{error instanceof Error ? error.message : String(error)}</p>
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
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authToken, setAuthToken] = useState(localStorage.getItem('ednaSupabaseToken') || '')
  const [supabaseUser, setSupabaseUser] = useState<any | null>(null)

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
    if (!out.url) throw new Error('Checkout did not return a Stripe URL.')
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

  const updateChain = async () => {
    if (!chainRef.current) { setChainStatus(null); return }
    setChainStatus({ ...chainRef.current.status(), identityConfidence: chainRef.current.identityConfidence?.() })
  }

  const genesis = () => run('edna-id-genesis', async () => {
    if (!proof) throw new Error('Interact with the page first so EDNA has a proof.')
    const chainCtor = (window as any).EDNAIDChain
    if (!chainCtor) throw new Error('EDNA ID chain script is not loaded.')
    const chain = chainCtor.createChain({})
    const out = await chain.genesis(handle, proof)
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
    setChainStatus(null)
  })

  const supabaseAuth = (mode: 'login' | 'signup') => run('supabase-auth', async () => {
    const out = mode === 'login' ? await signIn(email, password) : await signUp(email, password)
    const token = out.access_token || ''
    setAuthToken(token)
    setSupabaseUser(out.user || null)
    if (token) localStorage.setItem('ednaSupabaseToken', token)
    setInfo(mode === 'login' ? 'Supabase login successful.' : 'Supabase signup successful.')
  })

  const syncSupabase = () => run('supabase-sync', async () => {
    if (!authToken) throw new Error('Log in to Supabase first.')
    const out = await syncEdnaState(authToken, {
      account_id: status?.accountId || null,
      handle,
      session_id: sessionId,
      proof: proof ? { confidence: proof.confidence, classification: proof.classification, event_count: proof.eventCount } : null,
      chain_export: chainRef.current && typeof chainRef.current.exportState === 'function' ? chainRef.current.exportState() : null,
      ledger_head: status?.ledgerHead || null,
      app_version: '1.4.1-main.1',
    })
    setInfo(`Supabase sync stored: ${JSON.stringify(out)}`)
  })

  const confidence = Math.round((proof?.confidence ?? 0) * 1000) / 10
  const activeTier = status?.activeLicense?.tier as string | undefined
  const signals = proof?.signals ?? {}

  return (
    <main className="min-h-dvh bg-[#05070e] text-[#e6eefc]">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top_left,#1d2b55_0,#05070e_42%,#03040a_100%)]" />
      <div className="relative mx-auto max-w-7xl px-5 py-6 md:px-8">
        <header className="flex flex-col gap-5 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-cyan-300">EDNA Product Console</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight md:text-5xl">Human Sensoric · EDNA ID · Billing</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
              This app runs EDNA locally in your browser, uses the Cloudflare MCP/Billing endpoint for accounts and Stripe checkout,
              and can sync consent-gated state to Supabase. Raw biometric data never leaves this device.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-2 font-mono text-xs text-cyan-200">MCP {EDNA_MCP_URL.replace('https://', '')}</span>
            <span className={`rounded-full border px-3 py-2 font-mono text-xs ${proof?.classification === 'human_verified' ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : 'border-slate-500/40 bg-slate-500/10 text-slate-300'}`}>HUMAN {confidence}%</span>
            <a href="./overview/" className="rounded-full border border-violet-400/30 bg-violet-400/10 px-3 py-2 font-mono text-xs text-violet-200">Overview</a>
          </div>
        </header>

        {Boolean(info || error) && <div className="mt-5 space-y-3">{info && <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{info}</p>}<ErrorText error={error} /></div>}
        {busy && <p className="mt-4 font-mono text-xs uppercase tracking-[0.2em] text-cyan-300">Running: {busy}</p>}

        <section className="mt-8 grid gap-5 lg:grid-cols-3">
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-black/30 lg:col-span-2">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-slate-400">EDNA-1 · Enhanced Detection & Neural Analysis</p>
                <h2 className="mt-2 text-2xl font-bold">{proof?.classification || 'gathering_data'}</h2>
                <p className="mt-2 text-sm text-slate-300">Local events: {proof?.eventCount ?? 0} · elapsed {Math.round((proof?.elapsed ?? 0) * 10) / 10}s · session <span className="font-mono text-cyan-200">{sessionId}</span></p>
              </div>
              <input value={sessionId} onChange={(e) => setSessionId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64))} className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none ring-cyan-400/30 focus:ring md:w-64" aria-label="MCP session id" />
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SIGNAL_LABELS.map(([key, label]) => {
                const value = signals[key]
                const pct = typeof value === 'number' ? Math.round(value * 100) : 0
                return (
                  <div key={key} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400"><span>{label}</span><span>{typeof value === 'number' ? `${pct}%` : '··'}</span></div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500" style={{ width: `${pct}%` }} /></div>
                  </div>
                )
              })}
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-3">
              <button onClick={() => void submitProof()} className="rounded-2xl bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500 px-4 py-3 font-bold text-slate-950">Submit proof to MCP</button>
              <button onClick={() => void callTool()} className="rounded-2xl border border-cyan-400/40 bg-cyan-400/10 px-4 py-3 font-bold text-cyan-100">Call MCP tool</button>
              <select value={mcpTool} onChange={(e) => setMcpTool(e.target.value)} className="rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none">
                <option value="edna.get_live_brief">edna.get_live_brief</option>
                <option value="edna.get_human_context">edna.get_human_context</option>
                <option value="edna.get_response_guidance">edna.get_response_guidance</option>
                <option value="edna.get_writing_process">edna.get_writing_process</option>
                <option value="edna.get_verification_info">edna.get_verification_info</option>
              </select>
            </div>

            <div className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">MCP result</p>
              <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-cyan-100">{mcpResult ? JSON.stringify(mcpResult, null, 2) : 'No MCP result yet. Add an account key, submit a proof, then call a tool.'}</pre>
            </div>
          </div>

          <div className="rounded-3xl border border-violet-400/20 bg-violet-400/[0.06] p-5 shadow-2xl shadow-black/30">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-violet-200">EDNA ID · Local chain</p>
            <h2 className="mt-2 text-2xl font-bold">Continuity layer</h2>
            <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-slate-400" htmlFor="edna-handle">Handle</label>
            <input id="edna-handle" value={handle} onChange={(e) => setHandle(e.target.value.slice(0, 64))} className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none ring-violet-400/30 focus:ring" />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => void genesis()} disabled={!proof || proof.classification !== 'human_verified'} className="rounded-xl bg-violet-500 px-3 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-40">Genesis</button>
              <button onClick={() => void feedChain()} className="rounded-xl border border-violet-300/30 bg-violet-300/10 px-3 py-3 text-sm font-bold text-violet-100">Feed proof</button>
              <button onClick={() => void verifyResume()} className="rounded-xl border border-blue-300/30 bg-blue-300/10 px-3 py-3 text-sm font-bold text-blue-100">Verify resume</button>
              <button onClick={() => void verifyIntegrity()} className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-3 py-3 text-sm font-bold text-cyan-100">Integrity</button>
            </div>
            <button onClick={() => void revokeChain()} className="mt-2 w-full rounded-xl border border-rose-300/30 bg-rose-300/10 px-3 py-3 text-sm font-bold text-rose-100">Revoke local ID</button>
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Chain status</p>
              <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-violet-100">{chainStatus ? JSON.stringify(chainStatus, null, 2) : chainResult ? JSON.stringify(chainResult, null, 2) : 'No local EDNA ID chain yet. Reach HUMAN VERIFIED, then run Genesis.'}</pre>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-3">
          <div className="rounded-3xl border border-cyan-400/20 bg-cyan-400/[0.05] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-cyan-200">Account · Credits · Stripe</p>
            <h2 className="mt-2 text-2xl font-bold">Customer account</h2>
            <p className="mt-2 text-sm text-slate-300">The account key is your login. It is shown once and cannot be recovered.</p>
            <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-slate-400" htmlFor="account-key">Account key</label>
            <input id="account-key" value={accountKey} onChange={(e) => saveAccountKey(e.target.value)} className="mt-2 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none ring-cyan-400/30 focus:ring" placeholder="edna2_…" />
            {newKey && <div className="mt-3 rounded-2xl border border-amber-300/40 bg-amber-300/10 p-3 font-mono text-xs text-amber-100">SAVE NOW<br /><span className="break-all text-amber-50">{newKey}</span></div>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button onClick={() => void create()} className="rounded-xl bg-cyan-400 px-3 py-3 text-sm font-bold text-slate-950">Create</button>
              <button onClick={() => void refreshStatus()} className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-3 py-3 text-sm font-bold text-cyan-100">Login / refresh</button>
              <button onClick={() => void loadLedger()} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-bold text-slate-200">Ledger</button>
              <button onClick={() => { saveAccountKey(''); setStatus(null); setLedger([]); }} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm font-bold text-slate-200">Clear</button>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-black/25 p-4"><span className="text-xs text-slate-400">Balance</span><b className="mt-1 block text-2xl">{status?.balance ?? '—'}</b></div>
              <div className="rounded-2xl bg-black/25 p-4"><span className="text-xs text-slate-400">Usage</span><b className="mt-1 block text-2xl">{status?.usageCount ?? '—'}</b></div>
              <div className="rounded-2xl bg-black/25 p-4"><span className="text-xs text-slate-400">Ledger</span><b className="mt-1 block truncate font-mono text-sm">{status?.ledgerHead || '—'}</b></div>
              <div className="rounded-2xl bg-black/25 p-4"><span className="text-xs text-slate-400">License</span><b className="mt-1 block text-lg">{activeTier ? LICENSE_NAMES[activeTier] : 'None'}</b></div>
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Ledger head</p>
              <pre className="mt-3 max-h-44 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-cyan-100">{ledger.length ? JSON.stringify(ledger.slice(-8), null, 2) : status ? JSON.stringify(status, null, 2) : 'Not logged in.'}</pre>
            </div>
          </div>

          <div className="rounded-3xl border border-blue-400/20 bg-blue-400/[0.05] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-blue-200">Stripe checkout</p>
            <h2 className="mt-2 text-2xl font-bold">Credits & annual licenses</h2>
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4">
              <p className="text-sm text-slate-300">Usage credit: <b>{formatEuro(1)}</b> / MCP tool call · minimum pack 100</p>
              <div className="mt-4 flex gap-2">
                <input type="number" min={100} max={1000000} value={quantity} onChange={(e) => setQuantity(Math.max(100, Math.min(1000000, Number(e.target.value) || 100)))} className="w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none" />
                <button onClick={() => void buy({ kind: 'credits', quantity })} className="rounded-xl bg-blue-500 px-4 py-3 text-sm font-bold text-white">Buy</button>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {LICENSE_TIERS.map((l) => (
                <div key={l.tier} className={`rounded-2xl border p-4 ${tier === l.tier ? 'border-violet-300/50 bg-violet-300/10' : 'border-white/10 bg-black/20'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div><h3 className="font-bold">{l.name}</h3><p className="mt-1 text-xs leading-relaxed text-slate-300">{l.scope}</p></div>
                    <b className="text-right">{formatEuro(l.priceCents)}<span className="block text-xs font-normal text-slate-400">/year</span></b>
                  </div>
                  <button onClick={() => { setTier(l.tier); void buy({ kind: 'license', tier: l.tier }) }} className="mt-3 w-full rounded-xl border border-blue-300/30 bg-blue-400/10 px-3 py-2 text-sm font-bold text-blue-100">Buy via Stripe</button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-emerald-400/20 bg-emerald-400/[0.05] p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-200">Supabase backend</p>
            <h2 className="mt-2 text-2xl font-bold">Auth & encrypted sync</h2>
            <p className="mt-2 text-sm text-slate-300">Status: <b className={isSupabaseConfigured() ? 'text-emerald-200' : 'text-amber-200'}>{isSupabaseConfigured() ? 'configured' : 'not configured'}</b></p>
            <div className="mt-4 space-y-3">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="you@company.com" className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none" />
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-sm outline-none" />
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => void supabaseAuth('login')} className="rounded-xl bg-emerald-400 px-3 py-3 text-sm font-bold text-slate-950">Login</button>
                <button onClick={() => void supabaseAuth('signup')} className="rounded-xl border border-emerald-300/30 bg-emerald-300/10 px-3 py-3 text-sm font-bold text-emerald-100">Sign up</button>
              </div>
              <button onClick={() => void syncSupabase()} className="w-full rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-3 py-3 text-sm font-bold text-cyan-100">Sync to Supabase</button>
            </div>
            <div className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-slate-400">Supabase user</p>
              <pre className="mt-3 max-h-36 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-emerald-100">{authToken ? JSON.stringify({ loggedIn: true, email: supabaseUser?.email || email }, null, 2) : 'Not connected.'}</pre>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-slate-400">Supabase stores app state and encrypted chain snapshots only. MCP billing, credits and Stripe webhooks remain on the EDNA Cloudflare endpoint. Contact: {LICENSE_CONTACT}</p>
          </div>
        </section>
      </div>
    </main>
  )
}

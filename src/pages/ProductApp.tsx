import { openCookieSettings } from '@/components/CookieConsent'
import { useEffect, useRef, useState } from 'react'
import { getEdna, useEdna } from '@/hooks/useEdna'
import { EDNA_MCP_URL, SUPABASE_URL, SUPABASE_ANON_KEY, formatEuro } from '@/lib/config'
import { accountLedger, accountStatus, autoTopupCardCheckout, autoTopupGet, autoTopupPut, createAccount, createCheckout, mcpCall, oauthSession, paymentResult, serviceStatus } from '@/lib/ednaApi'
// Official @openos/login SDK — the one login, via the official OpenOS sign-in
// page (/auth/authorize): the button redirects there, the user signs in with
// EDNA ID handle + live motion, and the redirect back to /app carries a code
// that is exchanged for the session token.
import { MARK_SVG, signIn } from '../../sdk/openos-login/index.js'

// The registered first-party OpenOS client (redirect allowlist includes /app).
const OPENOS_CLIENT_ID = 'ocl_d430bb6ee1f563c5d1f00a67'
import { supabase } from '@/integrations/supabase/client'
import { oauthReturnPath } from '@/lib/oauth-return-path'
import { isSupabaseConfigured, syncEdnaState } from '@/lib/supabase'
import { createLoginKey, signBytes } from '@/lib/deviceLoginKey'
import { createPasskey, deviceIdentityHandle } from '@/lib/passkeyLogin'
import { exportIdentityBackup, importIdentityBackup } from '@/lib/identityBackup'
import MeshBackground from '@/components/MeshBackground'
import AboutOpenOS from '@/components/AboutOpenOS'

const SIGNAL_LABELS: Array<[string, string]> = [
  ['timingDistribution', 'Timing'], ['timingEntropy', 'Entropy'], ['autocorrelation', 'Autocorr'],
  ['naturalDrift', 'Drift'], ['pathCurvature', 'Curvature'], ['speedVariation', 'Speed'],
  ['scrollBehavior', 'Scroll'], ['deviceMotion', 'Motion'], ['contactArea', 'Contact'],
  ['clickDuration', 'Click'], ['readingPauses', 'Reading'], ['interactionMap', 'Map'],
  ['motionCharacter', 'Character'], ['corrections', 'Corrections'], ['typingBursts', 'Bursts'],
  ['eventRate', 'Event Rate'],
]

const CARD = 'min-w-0 rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-12px_rgba(15,23,42,0.08)]'
const LABEL = 'block text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500'
const INPUT = 'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10'
const BTN_PRIMARY = 'rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40'
const BTN_SECONDARY = 'rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'
const PRE = 'mt-3 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-700 ring-1 ring-slate-200/80'

function ErrorText({ error }: { error: unknown }) {
  if (!error) return null
  return <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error instanceof Error ? error.message : String(error)}</p>
}

export default function ProductApp() {
  const proof = useEdna(500)
  const engine = getEdna() as any
  const [accountKey, setAccountKey] = useState(() => localStorage.getItem('ednaAccountKey') || '')
  // OpenOS identity session: oat_ access token obtained by signing a challenge
  // with this device's non-extractable login key. The SAME account as accountKey.
  const [idToken, setIdToken] = useState(() => localStorage.getItem('ednaOatToken') || '')
  const activeAuth = () => idToken || accountKey
  const saveIdToken = (token: string) => {
    setIdToken(token)
    if (token) localStorage.setItem('ednaOatToken', token)
    else localStorage.removeItem('ednaOatToken')
  }
  const [newKey, setNewKey] = useState('')
  const [handle, setHandle] = useState(localStorage.getItem('ednaHandle') || 'demo-user')
  const [status, setStatus] = useState<any | null>(null)
  const [ledger, setLedger] = useState<Array<any>>([])
  const [busy, setBusy] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [info, setInfo] = useState('')
  const [quantity, setQuantity] = useState(100)
  // Auto top-up: recharge credits automatically when the balance falls below a threshold.
  const [autoTopup, setAutoTopup] = useState<any | null>(null)
  const [atEnabled, setAtEnabled] = useState(false)
  const [atThreshold, setAtThreshold] = useState(100)
  const [atQuantity, setAtQuantity] = useState(1000)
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
  const [aboutOpen, setAboutOpen] = useState(false)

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
    const auth = idToken || accountKey
    if (!auth) { setInfo('Sign in with OpenOS (or add the account key used for this purchase) to check activation.'); return }
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let attempts = 0
    const check = async () => {
      try {
        const result = await paymentResult(auth, session)
        if (cancelled) return
        setInfo(result.message)
        if (result.status === 'activated') setStatus(await accountStatus(auth))
        else if (result.status === 'pending' && ++attempts < 12) timer = setTimeout(check, 5000)
      } catch { if (!cancelled) setInfo('Payment verification is temporarily unavailable. Activation retries automatically; do not pay again.') }
    }
    void check()
    return () => { cancelled = true; if (timer) clearTimeout(timer) }
  }, [accountKey, idToken])

  useEffect(() => { localStorage.setItem('ednaSessionId', sessionId) }, [sessionId])
  useEffect(() => { localStorage.setItem('ednaHandle', handle) }, [handle])
  useEffect(() => {
    const auth = idToken || accountKey
    if (!auth) return
    accountStatus(auth).then(setStatus).catch((e) => {
      if (idToken) { saveIdToken(''); setInfo('Your OpenOS sign-in expired — press Login with OpenOS again.') }
      else setError(e)
    })
  }, [accountKey, idToken])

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
    const auth = activeAuth()
    if (!auth) throw new Error('Sign in with OpenOS or add your account key first.')
    setStatus(await accountStatus(auth))
    void loadAutoTopup()
  })

  // ── THE OpenOS login (official @openos/login SDK) ──
  // One product, one user, one login, one account: the EDNA ID handle + live
  // motion, OR the customer account key — both resolve to the SAME account.
  // The SDK owns the sign-in UI (openLogin overlay); this page renders only
  // the official button.
  const performLogin = async (input?: { handle?: string; accountKey?: string }) => {
    const key = (input?.accountKey ?? accountKey).trim()
    const h = (input?.handle ?? handle).trim().toLowerCase()
    if (!key && !h) throw new Error('Enter your EDNA ID handle or your account key.')
    if (!key && proof?.classification !== 'human_verified') throw new Error('Interact until HUMAN reaches 100 % — then sign in.')
    const out = await signIn({
      ...(key ? { accountKey: key } : { handle: h, proof: proof as { classification: string } }),
      signChallenge: async (msg: string) => {
        const sig = await signBytes(h, msg)
        if (!sig) throw new Error('No device login key for this handle on this device — run Genesis first, or restore / pair this device.')
        return [...sig].map((b) => b.toString(16).padStart(2, '0')).join('')
      },
    })
    if (out.kind === 'edna_id') {
      saveIdToken(out.session.access_token)
      setStatus(await accountStatus(out.session.access_token))
    } else {
      saveAccountKey(key)
      setStatus(out.status)
    }
    setLedger([])
  }

  const doLogin = (input?: { handle?: string; accountKey?: string }) => run('openos-login', async () => {
    await performLogin(input)
    setInfo('Signed in — handle + motion and account key are one account.')
  })

  const signOut = () => {
    saveIdToken('')
    saveAccountKey('')
    setStatus(null); setLedger([])
    setInfo('Signed out.')
  }

  const signedIn = !!status
  const humanPct = Math.floor((proof?.confidence ?? 0) * 1000) / 10
  const humanOk = proof?.classification === 'human_verified'

  // ── Official Login with OpenOS: the existing sign-in page at /auth/authorize ──
  // THE official button (same markup as the homepage / SDK docs) — one click goes
  // to the official OpenOS sign-in; the redirect back to /app?code=… is exchanged
  // for the oat_ session token below.
  const redirectUri = `${window.location.origin}/app`
  const officialLoginUrl = `${window.location.origin}/auth/authorize?client_id=${OPENOS_CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=profile&state=app`

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('code')
    if (params.get('error')) {
      setInfo(params.get('error') === 'access_denied' ? 'Login cancelled.' : `Login failed: ${params.get('error')}`)
      window.history.replaceState(null, '', '/app')
      return
    }
    if (!code) return
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${EDNA_MCP_URL}/login/token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ grant_type: 'authorization_code', code, client_id: OPENOS_CLIENT_ID }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error((data as any).error || `token exchange failed (${res.status})`)
        if (cancelled) return
        saveIdToken((data as any).access_token)
        setStatus(await accountStatus((data as any).access_token))
        setInfo('Signed in with OpenOS — welcome back.')
        window.history.replaceState(null, '', '/app')
        setTimeout(() => document.getElementById('billing')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200)
      } catch (e) {
        if (!cancelled) setError(e)
        window.history.replaceState(null, '', '/app')
      }
    })()
    return () => { cancelled = true }
  }, [])

  // Account creation lives in Genesis: the one account key is given there, once.
  // The customer account never generates a new key.

  const loadAutoTopup = () => run('load-auto-topup', async () => {
    const auth = activeAuth()
    if (!auth) return
    const cfg = await autoTopupGet(auth)
    setAutoTopup(cfg)
    setAtEnabled(!!cfg.enabled)
    setAtThreshold(cfg.threshold ?? 100)
    setAtQuantity(cfg.quantity ?? 1000)
  })

  const saveAutoTopup = () => run('save-auto-topup', async () => {
    const auth = activeAuth()
    if (!auth) { setInfo('Sign in with the official Login-with-OpenOS button to enable auto top-up.'); document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' }); return }
    const cfg = await autoTopupPut(auth, { enabled: atEnabled, threshold: atThreshold, quantity: atQuantity })
    setAutoTopup(cfg)
    setInfo('Auto top-up saved.')
  })

  const saveTopupCard = () => run('save-topup-card', async () => {
    const auth = activeAuth()
    if (!auth) { setInfo('Sign in with the official Login-with-OpenOS button to save a card for auto top-up.'); document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' }); return }
    const out = await autoTopupCardCheckout(auth, window.location.href)
    if (out.url) window.location.href = out.url
  })

  const loadLedger = () => run('load-ledger', async () => {
    const auth = activeAuth()
    if (!auth) throw new Error('Sign in with OpenOS or add your account key first.')
    const out = await accountLedger(auth)
    setLedger(out.entries)
    setInfo(`Ledger verified: ${out.chain?.ok === true ? 'ok' : 'not ok'} · head ${out.chain?.head || ''}`)
  })

  const buy = (payload: { kind: 'credits'; quantity: number } | { kind: 'license'; tier: string }) => run('checkout', async () => {
    const auth = activeAuth()
    if (!auth) { setInfo('Sign in with the official Login-with-OpenOS button to buy credits — after the login you land right back here.'); document.getElementById('account')?.scrollIntoView({ behavior: 'smooth' }); return }
    const out = await createCheckout(auth, payload)
    const destination = out.url ? new URL(out.url) : null
    if (!destination || destination.protocol !== 'https:' || !['checkout.stripe.com', 'checkout.openos.space'].includes(destination.hostname)) throw new Error('Checkout did not return a trusted Stripe URL.')
    window.location.href = out.url
  })

  const submitProof = () => run('submit-proof', async () => {
    const auth = activeAuth()
    if (!auth) throw new Error('Sign in with OpenOS or add your account key first.')
    const current = engine.getHumanProof() as any
    const context = typeof engine.getHumanContext === 'function' ? (engine as any).getHumanContext() : undefined
    const process = typeof engine.getWritingProcess === 'function' ? (engine as any).getWritingProcess() : undefined
    setMcpResult(await mcpCall(auth, sessionId, 'edna.submit_proof', {
      confidence: current.confidence,
      classification: current.classification,
      signals: current.signals,
      hashPattern: current.hashPattern,
      context,
      process,
      consent: { granted: true, scope: { mcp: true }, at: new Date().toISOString() },
    }))
    setStatus(await accountStatus(auth))
  })

  const callTool = () => run('mcp-call', async () => {
    const auth = activeAuth()
    if (!auth) throw new Error('Sign in with OpenOS or add your account key first.')
    setMcpResult(await mcpCall(auth, sessionId, mcpTool, {}))
    setStatus(await accountStatus(auth))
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
    // 1 device = 1 EDNA ID.
    const existing = await deviceIdentityHandle()
    if (existing && existing !== handle.trim().toLowerCase()) throw new Error(`This device already carries the EDNA ID “${existing}” — one account per device.`)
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
    // Full device enrollment at genesis: non-extractable login key + OS passkey,
    // merged into the chain state and synced, so handle login works from this
    // device and survives cache clears (passkey lives in the OS keychain).
    try {
      const st = JSON.parse(localStorage.getItem(CHAIN_KEY) || '{}')
      st.loginPublicJwk = await createLoginKey(handle)
      const pk = await createPasskey(handle)
      if (pk) st.passkeys = [...(Array.isArray(st.passkeys) ? st.passkeys : []), pk]
      localStorage.setItem(CHAIN_KEY, JSON.stringify(st))
      // The one account: Genesis is the beginning — the account key is given
      // exactly once here. The customer account never generates a new key.
      let key = accountKey
      if (key) {
        try {
          const st0 = await accountStatus(key)
          if ((st0.handle || '').trim().toLowerCase() !== handle.trim().toLowerCase()) key = ''
        } catch { key = '' }
      }
      if (!key) {
        const acc = await createAccount(handle)
        key = acc.accountKey
        saveAccountKey(key)
        setNewKey(key)
      }
      await syncEdnaState(key, { handle, chain_export: st, app_version: '1.4.2-main.1' })
      setInfo(pk ? 'EDNA ID created — device key + passkey (Touch ID / Face ID) secured.' : 'EDNA ID created — device key secured (passkey not available on this device).')
      void doLogin()
    } catch { /* identity exists locally; sync can be repeated later */ }
  })

  // Restore on a wiped / new device: pull the latest identity backup (chain,
  // vault, device keys, passkeys) from the server and continue locally.
  const restoreIdentity = () => run('edna-id-restore', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    const res = await fetch(`${SUPABASE_URL}/functions/v1/edna-sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ accountKey, mode: 'restore' }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) throw new Error((data as any).error || 'No identity backup found for this account.')
    localStorage.setItem(CHAIN_KEY, JSON.stringify(data.chain_export))
    const ctor = (window as any).EDNAIDChain
    const chain = ctor.createChain({})
    await chain.importState(data.chain_export)
    chainRef.current = chain
    await updateChain()
    setInfo(`Identity restored from backup (${new Date(data.backed_up_at).toLocaleString('de-CH')}). Now add this device: press Genesis once to enroll its device key + passkey.`)
  })

  // Add a passkey to an existing EDNA ID on this device (OS keychain —
  // survives PWA deletion and cache clears; syncs via iCloud / Google).
  const enrollPasskey = () => run('passkey-enroll', async () => {
    if (!accountKey) throw new Error('Add your account key first.')
    const h = handle.trim()
    if (!h) throw new Error('Enter your handle first.')
    const pk = await createPasskey(h)
    if (!pk) throw new Error('Passkey creation was cancelled or is not available on this device.')
    const st = JSON.parse(localStorage.getItem(CHAIN_KEY) || '{}')
    st.passkeys = [...(Array.isArray(st.passkeys) ? st.passkeys : []).filter((p: any) => p?.credentialId !== pk.credentialId), pk]
    localStorage.setItem(CHAIN_KEY, JSON.stringify(st))
    await syncEdnaState(accountKey, { handle: h, chain_export: st, app_version: '1.4.2-main.1' })
    setInfo('Passkey active — this device logs in with Touch ID / Face ID / fingerprint, even after cache clears.')
  })

  // Self-sovereign identity backup: encrypted file (AES-GCM-256 + owner
  // passphrase) that lives outside the browser — survives cache clears, PWA
  // deletion, even a lost/broken/stolen device. No Apple, no Google involved.
  const [backupPass, setBackupPass] = useState('')
  const backupFileRef = useRef<HTMLInputElement | null>(null)

  const exportBackup = () => run('identity-backup-export', async () => {
    const h = handle.trim()
    if (!h) throw new Error('Enter your handle first.')
    if (backupPass.length < 8) throw new Error('Choose a passphrase with at least 8 characters — it alone protects the backup file.')
    const name = await exportIdentityBackup(h, backupPass)
    if (!name) throw new Error('No EDNA ID on this device to back up — run Genesis first.')
    setInfo(`Identity backup saved as ${name}. Store it somewhere safe (USB stick, safe) — it restores your EDNA ID on any device, no Apple or Google needed.`)
  })

  const importBackup = (file: File) => run('identity-backup-import', async () => {
    if (backupPass.length < 1) throw new Error('Enter the backup passphrase first.')
    const existing = await deviceIdentityHandle()
    if (existing) throw new Error(`This device already carries the EDNA ID “${existing}” — one account per device.`)
    const text = await file.text()
    const res = await importIdentityBackup(text, backupPass)
    if (!res) throw new Error('Backup could not be decrypted — wrong passphrase or corrupted file.')
    const ctor = (window as any).EDNAIDChain
    if (res.hasChain && ctor) {
      const chain = ctor.createChain({})
      await chain.importState(JSON.parse(localStorage.getItem(CHAIN_KEY) || '{}'))
      chainRef.current = chain
      setHandle(res.handle)
      localStorage.setItem('ednaHandle', res.handle)
      await updateChain()
    }
    if (accountKey) {
      const st = JSON.parse(localStorage.getItem(CHAIN_KEY) || '{}')
      await syncEdnaState(accountKey, { handle: res.handle, chain_export: st, app_version: '1.4.2-main.1' })
    }
    setInfo(`EDNA ID “${res.handle}” restored from your backup file${res.hasLoginKey ? ' — device key reinstalled' : ''}. This device is yours again.`)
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

  // Genesis + account login now live in "Login with OpenOS" (/auth/authorize); chain helpers kept for MCP sync.
  void [revokeChain, loggingIn, genesisConsent, setGenesisConsent, loginConsent, setLoginConsent, identityLogin, setHandle, chainResult, enroll, verifyResult, genesis, feedChain, verifyResume, verifyIntegrity]
  const confidence = Math.round((proof?.confidence ?? 0) * 1000) / 10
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
              <a href="#account" className="transition hover:text-blue-700">Account &amp; Billing</a>
              <a href="#backend" className="transition hover:text-blue-700">Backend</a>
            </nav>
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
              <span className="hidden min-w-0 max-w-[16rem] truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600 lg:inline-block">
                MCP · {EDNA_MCP_URL.replace('https://', '')}
              </span>
              <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold tabular-nums ${human ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${human ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                HUMAN <span className="inline-block w-[5ch] text-right">{confidence}%</span>
              </span>
              <button onClick={() => setAboutOpen(true)} className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Über OpenOS</button>
              <a href="/" className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50">Overview</a>
            </div>
          </div>
        </header>
        <AboutOpenOS open={aboutOpen} onClose={() => setAboutOpen(false)} />

        <div className="mx-auto max-w-7xl px-5 pb-16 md:px-8">
          {/* ── Hero ─────────────────────────────────────────────── */}
          <section className="border-b border-slate-200/80 pb-10 pt-12">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-blue-700">EDNA Product Console</p>
            <h1 className="mt-3 max-w-3xl font-display text-3xl font-bold leading-[1.08] tracking-tight text-slate-900 sm:text-4xl md:text-5xl">
              Human Sensoric · EDNA ID · Billing
            </h1>
            <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-slate-600">
              EDNA runs locally in your browser. Accounts, payment confirmation and encrypted state are managed by OpenOS Cloud (EU-hosted).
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
          <section id="sensor" className="mt-10 grid scroll-mt-24 grid-cols-1 gap-6">
            <div className={CARD}>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">EDNA-1 · Enhanced Detection &amp; Neural Analysis</p>
                  <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Behavioral sensor stream</h2>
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

          </section>

          {/* ── Account · Billing · Device ─────────────────────────── */}
          <section id="account" className="mt-10 grid scroll-mt-24 grid-cols-1 gap-6 lg:grid-cols-3">
            {/* ── THE OpenOS login — one product, one user, one login, one account ── */}
            <div className={`scroll-mt-24 rounded-3xl bg-[#0b0e17] p-6 text-slate-200 ring-1 ring-slate-700/60 shadow-[0_24px_70px_-24px_rgba(79,70,229,.4)] sm:p-7 ${signedIn ? '' : 'mx-auto w-full max-w-xl lg:col-span-3'}`}>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-900 ring-1 ring-slate-700/70" dangerouslySetInnerHTML={{ __html: MARK_SVG }} />
                <div className="min-w-0">
                  <p className="text-lg font-bold leading-tight tracking-tight text-white">OpenOS</p>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-500">EDNA ID Identity Login</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Human</p>
                  <p className={`text-sm font-bold tabular-nums ${humanOk ? 'text-emerald-400' : 'text-slate-300'}`}>{humanPct}%</p>
                </div>
              </div>

              {signedIn ? (
                <>
                  <h2 className="mt-6 text-2xl font-bold tracking-tight text-white">Your OpenOS account</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    Signed in as <b className="font-semibold text-slate-100">{status?.handle || handle || '—'}</b> — one
                    login, one account. New accounts start with <b className="text-slate-100">100 credits</b>, free.
                  </p>
                  {newKey && <div className="mt-4 rounded-xl border border-amber-400/40 bg-amber-400/10 p-3 font-mono text-xs text-amber-200"><span className="font-bold">SAVE NOW — your one account key, shown once</span><br /><span className="break-all">{newKey}</span></div>}
                  <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3">
                    <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60 sm:p-4"><span className="text-xs font-medium text-slate-500">Balance</span><b className="mt-1 block text-xl font-bold tracking-tight text-white sm:text-2xl">{status?.balance ?? '—'}</b></div>
                    <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60 sm:p-4"><span className="text-xs font-medium text-slate-500">Usage</span><b className="mt-1 block text-xl font-bold tracking-tight text-white sm:text-2xl">{status?.usageCount ?? '—'}</b></div>
                    <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60 sm:p-4"><span className="text-xs font-medium text-slate-500">Ledger</span><b className="mt-1 block truncate font-mono text-sm text-slate-300">{status?.ledgerHead || '—'}</b></div>
                    <div className="rounded-xl bg-slate-900/70 p-3 ring-1 ring-slate-700/60 sm:p-4"><span className="text-xs font-medium text-slate-500">Status</span><b className="mt-1 block text-base font-bold text-emerald-400 sm:text-lg">Active</b></div>
                  </div>
                  <div className="mt-5 flex flex-wrap items-center gap-2">
                    <button onClick={() => void loadLedger()} className="rounded-xl border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-400 disabled:opacity-40" disabled={!activeAuth()}>Ledger</button>
                    <button onClick={() => void refreshStatus()} className="rounded-xl border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-400 disabled:opacity-40" disabled={!activeAuth()}>Refresh</button>
                    <button onClick={signOut} className="rounded-xl border border-slate-600 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-400">Sign out</button>
                    <span className="ml-auto text-xs text-slate-500">{idToken ? 'EDNA ID session' : 'Account key session'}</span>
                  </div>
                  {ledger.length > 0 && <pre className="mt-4 max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-900/70 p-4 font-mono text-xs leading-relaxed text-slate-300 ring-1 ring-slate-700/60">{JSON.stringify(ledger.slice(-8), null, 2)}</pre>}
                </>
              ) : (
                <>
                  <h2 className="mt-6 text-2xl font-bold tracking-tight text-white">Sign in to OpenOS</h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">
                    One login — your EDNA ID handle and live motion, or your account key. No password.
                    New accounts start with 100 credits, free.
                  </p>
                  <a
                    href={officialLoginUrl}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2.5 rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-px"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center" dangerouslySetInnerHTML={{ __html: MARK_SVG }} />
                    Login with OpenOS
                  </a>
                  <p className="mt-4 text-center text-xs leading-relaxed text-slate-500">
                    The official OpenOS sign-in — handle + live motion. No password.
                  </p>
                </>
              )}
            </div>

            {signedIn && (
            <div className={`${CARD} border-t-4 border-t-violet-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-700">EDNA ID · this device</p>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Device identity</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm tabular-nums">
                <div className="min-w-0 rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-200"><span className="text-xs font-medium text-slate-500">Handle</span><b className="mt-0.5 block truncate font-mono text-slate-700">{handle || '—'}</b></div>
                <div className="min-w-0 rounded-xl bg-slate-50/80 p-3 ring-1 ring-slate-200"><span className="text-xs font-medium text-slate-500">Chain</span><b className="mt-0.5 block truncate font-mono text-slate-700">{chainStatus?.status || chainStatus?.ednaId || (chainStatus ? 'active' : 'not on this device')}</b></div>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                <button onClick={() => void genesis()} className="font-semibold text-violet-700 transition hover:text-violet-900">Genesis on this device</button>
                <button onClick={() => void restoreIdentity()} className="font-semibold text-violet-700 transition hover:text-violet-900">Restore from backup</button>
                <button onClick={() => void enrollPasskey()} className="font-semibold text-violet-700 transition hover:text-violet-900">Activate passkey</button>
              </div>
              <div className="mt-3">
                <input
                  type="password"
                  value={backupPass}
                  onChange={(e) => setBackupPass(e.target.value)}
                  placeholder="Backup passphrase (min. 8 characters)"
                  autoComplete="off"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-violet-500"
                />
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <button onClick={() => void exportBackup()} className="font-semibold text-slate-500 transition hover:text-slate-800">Export backup file</button>
                  <button onClick={() => void backupFileRef.current?.click()} className="font-semibold text-slate-500 transition hover:text-slate-800">Import backup file</button>
                  <input
                    ref={backupFileRef}
                    type="file"
                    accept=".json,.ednaid.json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0]
                      if (f) void importBackup(f)
                      e.target.value = ''
                    }}
                  />
                </div>
              </div>
            </div>
            )}

            {signedIn && (
            <div id="billing" className={`${CARD} scroll-mt-24 border-t-4 border-t-sky-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-700">Stripe checkout · credits only</p>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Credits &amp; Billing</h2>
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <p className="text-sm text-slate-700">Usage credit: <b>{formatEuro(1)}</b> / MCP tool call · minimum pack 100 · up to 100,000,000,000 per purchase</p>
                <div className="mt-4 flex gap-2">
                  <input type="number" min={100} max={100000000000} value={quantity} onChange={(e) => setQuantity(Math.max(100, Math.min(100000000000, Number(e.target.value) || 100)))} className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 font-mono text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10" />
                  <button onClick={() => void buy({ kind: 'credits', quantity })} className={`${BTN_PRIMARY} whitespace-nowrap`}>Buy</button>
                </div>
              </div>

              {/* Auto top-up: never run dry */}
              <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex items-center justify-between">
                  <p className={LABEL}>Auto top-up</p>
                  <button
                    role="switch"
                    aria-checked={atEnabled}
                    onClick={() => setAtEnabled(!atEnabled)}
                    className={`relative h-6 w-11 rounded-full transition ${atEnabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${atEnabled ? 'left-[22px]' : 'left-0.5'}`} />
                  </button>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  When your balance falls below the threshold, OpenOS automatically buys the pack and charges your
                  saved card — off-session, no clicks.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Below (credits)</span>
                    <input type="number" min={0} value={atThreshold} onChange={(e) => setAtThreshold(Math.max(0, Number(e.target.value) || 0))} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-blue-500" />
                  </label>
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Buy (credits)</span>
                    <input type="number" min={100} max={100000000000} value={atQuantity} onChange={(e) => setAtQuantity(Math.max(100, Math.min(100000000000, Number(e.target.value) || 100)))} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm outline-none focus:border-blue-500" />
                  </label>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button onClick={() => void saveAutoTopup()} className={BTN_PRIMARY} disabled={!activeAuth()}>Save auto top-up</button>
                  {autoTopup?.card
                    ? <span className="text-xs font-semibold text-emerald-700">Card saved · {autoTopup.card.brand} ··{autoTopup.card.last4}</span>
                    : <button onClick={() => void saveTopupCard()} className={BTN_SECONDARY} disabled={!activeAuth()}>Save card for auto top-up</button>}
                </div>
                {autoTopup?.last_topup_at && <p className="mt-2 text-xs text-slate-500">Last auto top-up: {new Date(autoTopup.last_topup_at).toLocaleString()}</p>}
              </div>
            </div>
            )}
          </section>

          {/* ── Backend ────────────────────────────────────────────── */}
          <section id="backend" className="mt-6 grid scroll-mt-24 grid-cols-1 gap-6">
            <div className={`${CARD} scroll-mt-24 border-t-4 border-t-emerald-500`}>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">Supabase backend</p>
              <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">Encrypted state sync</h2>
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
              <p className="mt-5 text-xs leading-relaxed text-slate-500">Payment confirmation and credit activation are processed automatically by OpenOS Cloud.</p>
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

/**
 * @openos/login — Login with OpenOS: passwordless, human-verified sign-in.
 * Dependency-free ESM. Works in browsers and Node.js >= 18.
 *
 * Flow: renderButton/login → user signs in at openos.space (EDNA ID handle + live Chladni chain,
 * no password) → redirect back with ?code=… → exchangeCode (server-side) →
 * access_token + ES256 id_token (verifyIdToken or any OIDC lib via /login/jwks).
 */

export const DEFAULT_AUTHORIZE_URL = 'https://openos.space/auth/authorize'
export const DEFAULT_ENDPOINT = 'https://bxpbagugwqxzoovicqyq.supabase.co/functions/v1/edna-mcp'

export const MARK_SVG = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><defs><linearGradient id="__osg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#818cf8"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#__osg)" stroke-width="2"/><path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#__osg)" stroke-width="2.4" stroke-linecap="round"/><path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round"/><path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2.4" fill="url(#__osg)"/></svg>`

/** Build the authorization URL the user is sent to. */
export function authorizeUrl({ clientId, redirectUri, scope = 'profile', state = '', authorize = DEFAULT_AUTHORIZE_URL }) {
  if (!clientId || !redirectUri) throw new Error('clientId and redirectUri are required')
  const u = new URL(authorize)
  u.searchParams.set('client_id', clientId)
  u.searchParams.set('redirect_uri', redirectUri)
  if (scope) u.searchParams.set('scope', scope)
  if (state) u.searchParams.set('state', state)
  return u.toString()
}

/** Redirect the current window to the Login with OpenOS consent page. */
export function login(opts) {
  window.location.href = authorizeUrl(opts)
}

/**
 * Render the official "Login with OpenOS" button into a container.
 * Two modes:
 *  - Default: an <a> that redirects to the OpenOS consent page (redirect flow).
 *  - opts.onClick given: a <button> that runs the integrated flow in place
 *    (same origin / first-party apps). opts.disabled greys the button out.
 * @param {HTMLElement} container
 * @param {{ clientId?: string, redirectUri?: string, scope?: string, state?: string, theme?: 'dark'|'light', lang?: 'en'|'de', label?: string, disabled?: boolean, busy?: boolean, onClick?: (ev: Event) => void, authorize?: string }} opts
 */
export function renderButton(container, opts) {  const { theme = 'dark', lang = 'en', label, disabled = false, busy = false, onClick } = opts || {}
  const dark = theme !== 'light'
  const styles = {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
    padding: '13px 22px', borderRadius: '16px', textDecoration: 'none', cursor: 'pointer',
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: '15px', fontWeight: '600', letterSpacing: '0.01em', border: 'none', width: '100%',
    transition: 'transform .12s ease, box-shadow .12s ease, background .12s ease, opacity .12s ease',
    ...(dark
      ? { background: '#0b0e17', color: '#f1f5f9', border: '1px solid rgba(148,163,184,.25)', boxShadow: '0 8px 24px -8px rgba(79,70,229,.45)' }
      : { background: '#ffffff', color: '#0f172a', border: '1px solid rgba(15,23,42,.12)', boxShadow: '0 8px 24px -12px rgba(15,23,42,.25)' }),
    ...(disabled || busy ? { opacity: '.45', cursor: 'not-allowed' } : {}),
  }
  const text = label || (lang === 'de' ? 'Anmelden mit OpenOS' : 'Login with OpenOS')
  const html = `${MARK_SVG}<span>${busy ? '…' : text}</span>`
  let el
  if (typeof onClick === 'function') {
    el = document.createElement('button')
    el.type = 'button'
    Object.assign(el.style, styles)
    el.innerHTML = html
    if (!disabled && !busy) el.addEventListener('click', onClick)
  } else {
    el = document.createElement('a')
    el.href = authorizeUrl(opts)
    el.setAttribute('data-openos-login', '')
    Object.assign(el.style, styles)
    el.innerHTML = html
  }
  el.onmouseenter = () => { if (!disabled && !busy) el.style.transform = 'translateY(-1px)' }
  el.onmouseleave = () => { el.style.transform = 'translateY(0)' }
  container.appendChild(el)
  return el
}

// ── Official OpenOS login overlay ──
// The SDK owns the complete sign-in UI: handle + live motion (human proof) or
// account key. The host page renders ONLY the official button; clicking it
// opens this overlay. onLogin resolves → overlay closes; throws → error shows.

let __openOverlay = null

const I18N = {
  en: {
    title: 'Sign in with OpenOS',
    subtitle: 'Your EDNA ID handle and your live motion — or your account key. One login, one account. No password.',
    handle: 'EDNA ID handle',
    handlePh: 'your-handle',
    motion: 'Motion login',
    motionHint: 'Move your mouse or touch the trackpad until HUMAN reaches 100 %',
    verified: 'human verified ✓',
    key: 'Account key',
    keyPh: 'edna2_… — given once at Genesis',
    signIn: 'Sign in',
    cancel: 'Cancel',
  },
  de: {
    title: 'Anmelden mit OpenOS',
    subtitle: 'Dein EDNA-ID-Handle und deine live Bewegung — oder dein Account-Key. Ein Login, ein Account. Kein Passwort.',
    handle: 'EDNA-ID-Handle',
    handlePh: 'dein-handle',
    motion: 'Motion-Login',
    motionHint: 'Maus bewegen oder Touchpad berühren, bis HUMAN 100 % erreicht',
    verified: 'Mensch bestätigt ✓',
    key: 'Account-Key',
    keyPh: 'edna2_… — einmalig bei Genesis vergeben',
    signIn: 'Anmelden',
    cancel: 'Abbrechen',
  },
}

/**
 * Open the official Login-with-OpenOS overlay (the SDK's own sign-in UI).
 * @param {{ lang?: 'en'|'de', getProof?: () => { classification?: string, confidence?: number } | null,
 *           onLogin: (input: { handle: string, accountKey: string }) => Promise<void>,
 *           onClose?: () => void }} opts
 * @returns {{ close: () => void }}
 */
export function openLogin(opts = {}) {
  if (__openOverlay) __openOverlay.close()
  const t = I18N[opts.lang === 'de' ? 'de' : 'en']
  const doc = document
  const el = (tag, style, parent) => {
    const n = doc.createElement(tag)
    Object.assign(n.style, style)
    if (parent) parent.appendChild(n)
    return n
  }
  const inputStyle = {
    width: '100%', boxSizing: 'border-box', marginTop: '8px', borderRadius: '14px',
    border: '1px solid rgba(71,85,105,.7)', background: 'rgba(2,6,23,.6)', color: '#a5f3fc',
    padding: '12px 14px', fontSize: '15px', outline: 'none', fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  }
  const labelStyle = { display: 'block', fontSize: '11px', fontWeight: '700', letterSpacing: '.14em', textTransform: 'uppercase', color: '#64748b' }

  const backdrop = el('div', {
    position: 'fixed', inset: '0', zIndex: '99999', background: 'rgba(2,6,23,.72)', backdropFilter: 'blur(6px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
  }, doc.body)
  const card = el('div', {
    width: '100%', maxWidth: '430px', maxHeight: '92vh', overflowY: 'auto', borderRadius: '22px', padding: '28px 26px 22px',
    background: 'linear-gradient(160deg, #0c1428 0%, #070b16 100%)', border: '1px solid rgba(148,163,184,.22)',
    boxShadow: '0 32px 90px -20px rgba(0,0,0,.75)', color: '#e2e8f0', position: 'relative',
  }, backdrop)

  const head = el('div', { display: 'flex', alignItems: 'center', gap: '12px' }, card)
  head.innerHTML = MARK_SVG
  const headTxt = el('div', { flex: '1' }, head)
  headTxt.innerHTML = `<div style="font-size:18px;font-weight:800;letter-spacing:-.01em;color:#f8fafc">${t.title}</div>
    <div style="font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#22d3ee;margin-top:2px">EDNA ID · passwordless</div>`
  const x = el('button', { border: 'none', background: 'transparent', color: '#64748b', fontSize: '22px', cursor: 'pointer', lineHeight: '1', padding: '4px' }, head)
  x.setAttribute('aria-label', 'Close')
  x.innerHTML = '×'

  el('p', { margin: '14px 0 0', fontSize: '13.5px', lineHeight: '1.55', color: '#94a3b8' }, card).textContent = t.subtitle

  const handleLabel = el('label', { display: 'block', marginTop: '20px' }, card)
  handleLabel.innerHTML = `<span style="${css(labelStyle)}">${t.handle}</span>`
  const handleInput = el('input', inputStyle, handleLabel)
  handleInput.placeholder = t.handlePh
  handleInput.setAttribute('autocomplete', 'username')

  const motion = el('div', { marginTop: '14px', borderRadius: '16px', border: '1px solid rgba(71,85,105,.5)', background: 'rgba(2,6,23,.4)', padding: '12px 14px' }, card)
  const motionRow = el('div', { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, motion)
  motionRow.innerHTML = `<span style="${css(labelStyle)};margin:0">${t.motion}</span>`
  const motionState = el('span', { fontSize: '11px', fontWeight: '700', letterSpacing: '.1em', textTransform: 'uppercase', color: '#94a3b8' }, motionRow)
  const motionHint = el('p', { margin: '8px 0 0', fontSize: '12px', color: '#64748b' }, motion)
  motionHint.textContent = t.motionHint
  const barWrap = el('div', { marginTop: '10px', height: '6px', borderRadius: '999px', background: '#1e293b', overflow: 'hidden' }, motion)
  const bar = el('div', { height: '100%', borderRadius: '999px', width: '0%', transition: 'width .4s ease, background .4s ease', background: '#22d3ee' }, barWrap)

  const keyLabel = el('label', { display: 'block', marginTop: '16px' }, card)
  keyLabel.innerHTML = `<span style="${css(labelStyle)}">${t.key}</span>`
  const keyInput = el('input', { ...inputStyle, fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '13px' }, keyLabel)
  keyInput.placeholder = t.keyPh
  keyInput.setAttribute('autocomplete', 'off')

  const errBox = el('p', { margin: '12px 0 0', fontSize: '13px', fontWeight: '600', color: '#f87171', display: 'none' }, card)

  const btnBox = el('div', { marginTop: '18px' }, card)
  const signBtn = renderButton(btnBox, { theme: 'dark', label: t.signIn, onClick: () => {} })
  const cancel = el('button', {
    display: 'block', margin: '12px auto 0', border: 'none', background: 'transparent', cursor: 'pointer',
    color: '#64748b', fontSize: '13px', fontWeight: '600', fontFamily: 'inherit',
  }, card)
  cancel.textContent = t.cancel

  const state = { humanOk: false, pct: 0 }
  const refresh = () => {
    const p = typeof opts.getProof === 'function' ? opts.getProof() : null
    state.humanOk = p?.classification === 'human_verified'
    state.pct = Math.floor((p?.confidence ?? 0) * 1000) / 10
    motionState.textContent = state.humanOk ? t.verified : `HUMAN ${state.pct} %`
    motionState.style.color = state.humanOk ? '#34d399' : '#94a3b8'
    bar.style.width = `${Math.min(100, state.pct)}%`
    bar.style.background = state.humanOk ? '#34d399' : '#22d3ee'
  }
  const poll = setInterval(refresh, 250)
  refresh()

  let closed = false
  const close = () => {
    if (closed) return
    closed = true
    clearInterval(poll)
    doc.removeEventListener('keydown', onKey)
    backdrop.remove()
    __openOverlay = null
    opts.onClose?.()
  }
  const onKey = (e) => { if (e.key === 'Escape') close() }
  doc.addEventListener('keydown', onKey)
  x.addEventListener('click', close)
  cancel.addEventListener('click', close)
  backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close() })

  signBtn.addEventListener('click', async () => {
    const handle = handleInput.value.trim()
    const accountKey = keyInput.value.trim()
    errBox.style.display = 'none'
    if (!accountKey && !state.humanOk) {
      errBox.textContent = t.motionHint
      errBox.style.display = 'block'
      return
    }
    signBtn.style.opacity = '.55'
    signBtn.style.pointerEvents = 'none'
    try {
      await opts.onLogin({ handle, accountKey })
      close()
    } catch (e) {
      errBox.textContent = e?.message || String(e)
      errBox.style.display = 'block'
    } finally {
      signBtn.style.opacity = '1'
      signBtn.style.pointerEvents = 'auto'
    }
  })

  __openOverlay = { close }
  return { close }
}

function css(obj) {
  return Object.entries(obj).map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}:${v}`).join(';')
}

/**
 * Integrated session login (first-party, no redirect): the device's
 * non-extractable EDNA ID login key signs a timestamped challenge after a live
 * human proof. Returns { access_token, token_type, expires_in, account_id } —
 * the SAME account as the customer account key.
 */
export async function sessionLogin({ handle, proof, ts, signature, endpoint = DEFAULT_ENDPOINT, fetchImpl }) {
  const f = fetchImpl || fetch
  if (!handle) throw new Error('handle required')
  if (!proof || proof.classification !== 'human_verified') throw new Error('live human verification required — interact until HUMAN reaches 100 %')
  if (!/^[0-9a-f]{128}$/.test(String(signature || ''))) throw new Error('device signature required (128 hex chars)')
  const res = await f(`${endpoint}/identity/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handle: String(handle).trim().toLowerCase(), ts, signature, human: true }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `identity session failed (${res.status})`)
  return data
}

/**
 * Customer account key login — the edna2_… key given once at Genesis. Returns
 * the account status; the key IS the session credential (same account as the
 * EDNA ID login).
 */
export async function accountKeyLogin(accountKey, { endpoint = DEFAULT_ENDPOINT, fetchImpl } = {}) {
  const f = fetchImpl || fetch
  if (!/^edna2_[0-9a-f]{32}$/.test(String(accountKey || ''))) throw new Error('valid edna2_ account key required')
  const res = await f(`${endpoint}/account/status`, {
    headers: { Authorization: `Bearer ${accountKey}` },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `account login failed (${res.status})`)
  return data
}

/**
 * One login, two ways in — the official OpenOS login entry point.
 * Pass either { handle, proof, signChallenge } (EDNA ID motion login) or
 * { accountKey } (customer key) — both resolve to the SAME account.
 * signChallenge: (message: string) => Promise<hex-signature> using the device key.
 */
export async function signIn({ handle, proof, signChallenge, accountKey, endpoint = DEFAULT_ENDPOINT, fetchImpl } = {}) {
  if (accountKey) return { kind: 'account_key', status: await accountKeyLogin(accountKey, { endpoint, fetchImpl }) }
  if (!handle) throw new Error('handle or account key required')
  const ts = Math.floor(Date.now() / 1000)
  const h = String(handle).trim().toLowerCase()
  const signature = await signChallenge(`openos-identity|${h}|${ts}`)
  const out = await sessionLogin({ handle: h, proof, ts, signature, endpoint, fetchImpl })
  return { kind: 'edna_id', session: out }
}

/** Parse the redirect callback: returns { code, state } or { error }. */
export function parseCallback(url = (typeof window !== 'undefined' ? window.location.href : '')) {
  const u = new URL(url)
  const error = u.searchParams.get('error')
  if (error) return { error }
  const code = u.searchParams.get('code')
  if (!code) return null
  return { code, state: u.searchParams.get('state') || '' }
}

/**
 * Exchange the authorization code for tokens. SERVER-SIDE ONLY — it uses the
 * client secret. Returns { access_token, id_token, token_type, expires_in }.
 */
export async function exchangeCode({ code, clientId, clientSecret, endpoint = DEFAULT_ENDPOINT, fetchImpl }) {
  const f = fetchImpl || fetch
  const res = await f(`${endpoint}/login/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ grant_type: 'authorization_code', code, client_id: clientId, client_secret: clientSecret }),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `token exchange failed (${res.status})`)
  return data
}

/** Fetch the logged-in user's profile with an opaque access token. */
export async function fetchUserInfo(accessToken, { endpoint = DEFAULT_ENDPOINT, fetchImpl } = {}) {
  const f = fetchImpl || fetch
  const res = await f(`${endpoint}/login/userinfo`, { headers: { Authorization: `Bearer ${accessToken}` } })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || `userinfo failed (${res.status})`)
  return data
}

const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

/**
 * Verify an ES256 id_token against the OpenOS JWKS (WebCrypto — no deps).
 * Checks signature, exp, iss and (if given) aud. Returns the claims.
 */
export async function verifyIdToken(idToken, { endpoint = DEFAULT_ENDPOINT, audience, issuer = `${DEFAULT_ENDPOINT}`, fetchImpl } = {}) {
  const f = fetchImpl || fetch
  const [h, p, s] = String(idToken).split('.')
  if (!h || !p || !s) throw new Error('malformed id_token')
  const header = JSON.parse(new TextDecoder().decode(b64url(h)))
  const claims = JSON.parse(new TextDecoder().decode(b64url(p)))
  if (header.alg !== 'ES256') throw new Error('unexpected alg')
  const { keys } = await (await f(`${endpoint}/login/jwks`)).json()
  const jwk = keys.find((k) => k.kid === header.kid)
  if (!jwk) throw new Error('unknown signing key')
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' }, key, b64url(s), new TextEncoder().encode(`${h}.${p}`),
  )
  if (!ok) throw new Error('invalid signature')
  if (claims.exp && claims.exp * 1000 < Date.now()) throw new Error('id_token expired')
  if (claims.iss !== issuer) throw new Error('unexpected issuer')
  if (audience && claims.aud !== audience) throw new Error('unexpected audience')
  return claims
}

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

const MARK_SVG = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><defs><linearGradient id="__osg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#818cf8"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#__osg)" stroke-width="2"/><path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#__osg)" stroke-width="2.4" stroke-linecap="round"/><path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" stroke-width="2.2" stroke-linecap="round"/><path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="24" r="2.4" fill="url(#__osg)"/></svg>`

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
 * @param {HTMLElement} container
 * @param {{ clientId: string, redirectUri: string, scope?: string, state?: string, theme?: 'dark'|'light', lang?: 'en'|'de', authorize?: string }} opts
 */
export function renderButton(container, opts) {
  const { theme = 'dark', lang = 'en' } = opts || {}
  const a = document.createElement('a')
  a.href = authorizeUrl(opts)
  a.setAttribute('data-openos-login', '')
  const dark = theme !== 'light'
  Object.assign(a.style, {
    display: 'inline-flex', alignItems: 'center', gap: '10px',
    padding: '11px 20px', borderRadius: '14px', textDecoration: 'none',
    fontFamily: "system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: '14px', fontWeight: '600', letterSpacing: '0.01em',
    transition: 'transform .12s ease, box-shadow .12s ease, background .12s ease',
    ...(dark
      ? { background: '#0b0e17', color: '#f1f5f9', border: '1px solid rgba(148,163,184,.25)', boxShadow: '0 8px 24px -8px rgba(79,70,229,.45)' }
      : { background: '#ffffff', color: '#0f172a', border: '1px solid rgba(15,23,42,.12)', boxShadow: '0 8px 24px -12px rgba(15,23,42,.25)' }),
  })
  a.innerHTML = `${MARK_SVG}<span>${lang === 'de' ? 'Anmelden mit OpenOS' : 'Login with OpenOS'}</span>`
  a.onmouseenter = () => { a.style.transform = 'translateY(-1px)' }
  a.onmouseleave = () => { a.style.transform = 'translateY(0)' }
  container.appendChild(a)
  return a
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

# Login with OpenOS — `@openos/login`

Passwordless, human-verified sign-in for your app — like “Sign in with Google”, but every login is backed by an EDNA ID: a behavioral human-continuity proof computed **on the user's device**. No passwords, no email addresses, no credentials to leak.

Authorization-code flow against the OpenOS identity endpoints. Works in any framework — or none.

## 1 · Register your app (once)

```bash
curl -X POST https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-mcp/login/register \
  -H 'Content-Type: application/json' \
  -d '{ "name": "My App", "redirect_uris": ["https://myapp.com/auth/callback"] }'
```

→ `{ "client_id": "ocl_…", "client_secret": "ocs_…" }` — the secret is shown **once**. Keep it on your server.

## 2 · Add the button (browser)

```html
<div id="openos-login"></div>
<script type="module">
  import { renderButton } from '@openos/login'
  renderButton(document.getElementById('openos-login'), {
    clientId: 'ocl_…',
    redirectUri: 'https://myapp.com/auth/callback',
    scope: 'profile',
    state: crypto.randomUUID(),        // CSRF protection — verify on callback
    theme: 'dark',                     // or 'light'
    lang: 'en',                        // or 'de'
  })
</script>
```

React: call `renderButton` in a `useEffect` on a ref container — or build your own button and call `login({ … })` on click.

## 3 · Handle the callback

```ts
import { parseCallback, exchangeCode, fetchUserInfo } from '@openos/login'

// browser: hand the code to your server
const cb = parseCallback()             // { code, state } | { error } | null

// server (Node/Express/anything):
const tokens = await exchangeCode({
  code: cb.code,
  clientId: process.env.OPENOS_CLIENT_ID,
  clientSecret: process.env.OPENOS_CLIENT_SECRET,
})
// tokens.access_token → 30-day opaque token
// tokens.id_token     → ES256 JWT (1 h), verify locally:
```

## 4 · Verify the identity

```ts
import { verifyIdToken } from '@openos/login'

const claims = await verifyIdToken(tokens.id_token, { audience: 'ocl_…' })
// claims.sub = stable EDNA account id — your user key
```

Any OIDC-capable library works too: JWKS at `GET /login/jwks`, issuer `https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-mcp`.

Long-lived profile lookup server-side:

```ts
const user = await fetchUserInfo(tokens.access_token)   // { sub, scope, … }
```

## Reference

| Endpoint | Method | Purpose |
|---|---|---|
| `/login/register` | POST | Register app → `client_id` + one-time `client_secret` |
| `/login/begin` | POST | Validate + open a login request (the consent page does this) |
| `/login/request?id=` | GET | Public info for the consent page |
| `/login/handle_start` | POST | EDNA ID login: handle → challenge |
| `/login/verify` | POST | Live Chladni pattern vs vault — 3 × 100 % → code |
| `/login/token` | POST | Code + secret → `access_token` + `id_token` |
| `/login/userinfo` | GET | Bearer access token → profile |
| `/login/jwks` | GET | Public ES256 keys |

Rules: `redirect_uri` must exactly match a registered URI (https only; `http://localhost` allowed for development). Codes are single-use and expire after 10 minutes. Users sign in with their EDNA ID handle and their live behavior (3 consecutive 100% Chladni-pattern matches against their own vault — no password, no key). EDNA ID is created free at [openos.space/app](https://openos.space/app#account).

License: EPCAL-1.0 — see [openos.space/developers/login](https://openos.space/developers/login).

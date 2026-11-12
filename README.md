# openos.space — EDNA Engine site (source)

This is the source of the EDNA overview page served at
[openos.space](https://openos.space/) (Vite + React + Tailwind).

The engine walkthrough pages (`verify/`, `sensor/`, `chain/`, `field-test/`) are hand-written
and live directly in `docs/`; the global menu is `docs/nav.js`.

## Login with OpenOS — EDNA ID identity login, passwordless by design

OpenOS is an **identity provider**: any product can embed a **“Login with OpenOS”**
button — like *Sign in with Google*, except every login is backed by an **EDNA ID**,
human continuity proven on the user's own device.

**The user types their handle and moves the mouse. That is the whole login.**
No passwords, no e-mails, no account keys — nothing to phish, nothing to leak.

- Standard **OAuth 2.0 authorization-code flow** (OIDC-lite)
- EDNA ID identity login: the live Chladni pattern is matched against the user's
  own synced vault — **3 consecutive 100% matches authenticate the session**
  (`edna_identity_verify` semantics: handle commitment + behavioral overlap)
- `id_token` is an **ES256 JWT**, verifiable against the public JWKS endpoint —
  no shared secrets in your frontend
- One-time codes (10-minute TTL), opaque 30-day access tokens
- Consent UI lives at [`/auth/authorize`](https://openos.space/auth/authorize);
  docs + the live button at [`/developers/login`](https://openos.space/developers/login)

### Integrate in minutes

```ts
import { renderButton, login } from '@openos/login'

// The official button — dark or light, en or de
renderButton('#login', { clientId: 'ocl_…', theme: 'dark', lang: 'en' })

// …or drive the flow yourself
const { idToken, user } = await login({
  clientId: 'ocl_…',
  redirectUri: 'https://yourapp.com/callback',
})
```

| Endpoint | Method | Purpose |
|---|---|---|
| `/login/register` | POST | Register your app → `client_id` + `client_secret` |
| `/login/begin` | POST | Start an authorization request |
| `/login/handle_start` | POST | EDNA ID login: handle → challenge |
| `/login/verify` | POST | Live Chladni pattern vs vault — 3 × 100 % → one-time code |
| `/login/token` | POST | Exchange code → `id_token` + `access_token` |
| `/login/userinfo` | GET | Subject + scopes for an access token |
| `/login/jwks` | GET | Public ES256 signing keys |

Endpoint base: `https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1/edna-mcp`.
The SDK lives in [`sdk/openos-login/`](sdk/openos-login/) (dependency-free ESM,
`verifyIdToken` uses WebCrypto + JWKS).

## Develop

```bash
npm install
npm run dev
```

## Build & deploy

```bash
npm run build          # tsc -b && vite build → dist/
```

Then sync into the GitHub Pages directory (from the repository root):

```bash
cp dist/index.html docs/index.html
cp dist/assets/* docs/assets/          # remove stale hashed assets
# re-inject the global menu into the built page:
#   <body> → <body>\n<script src="/EDNA/nav.js"></script>
```

Do **not** copy `dist/verify/` or `dist/field-test/` over `docs/verify/` and
`docs/field-test/` — the checked-in versions in `docs/` are the maintained ones.

`dist/edna.js`, manifests and machine-readable files are copies of the engine
artifacts; keep them identical with `../src/` when releasing.

Copyright (c) 2026 Sebastian Kläy (@sebklaey). All Rights Reserved.
License: see the repository root `LICENSE` (EPCAL-1.0) — production use requires a commercial license; accounts and usage are managed via https://openos.space.

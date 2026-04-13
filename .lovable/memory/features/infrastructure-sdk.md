---
name: OpenOS Infrastructure SDK + API
description: EDNA SDK (public/edna-sdk.js), verify-chain Edge Function, Developer Docs (/developer), 6-tier Paddle pricing from Free to Enterprise Unlimited
type: feature
---
## Infrastructure Components

1. **EDNA SDK** — `public/edna-sdk.js`, zero-dependency, `<script>` embeddable
   - `EdnaSDK.observe()` → `.getProof()` → `.verify()` → `.showSeal()`
   - Built-in Presence Chain, auto-signs blocks every 3s
   - Callbacks: `.onHuman()`, `.onBot()`

2. **Verify Chain API** — `supabase/functions/verify-chain/index.ts`
   - POST endpoint, validates chain integrity + identity level
   - Returns: valid, level (A+/A/B/C/pending/none), isHuman, confidence
   - No behavioral data transmitted — only hashes

3. **Developer Docs** — `/developer` route (public, no auth required)
   - Quick Start, API Reference, Pricing tabs
   - Code examples for script tag, verify, seal

## Pricing (Paddle, live)
- Free: $0, 100 verifications/month
- Starter: $99/mo ($950.40/yr), 10,000 verifications/month
- Business: $799/mo ($7,670.40/yr), 100,000 verifications/month
- Enterprise Growth: $3,999/mo ($38,390.40/yr), 1M verifications/month
- Enterprise Scale: $15,999/mo, 10M verifications/month
- Enterprise Unlimited: $79,999/mo, unlimited verifications

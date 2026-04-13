---
name: OpenOS Infrastructure SDK + API
description: EDNA SDK (public/edna-sdk.js), verify-chain Edge Function, Developer Docs (/developer), Freemium pricing 1000 free/mo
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

## Pricing Model
- Free: 1,000 verifications/month
- Growth: $29/mo + 50,000 included + $0.001 overage
- Enterprise: Custom volume pricing

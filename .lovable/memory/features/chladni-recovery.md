---
name: Chladni Behavioral Recovery
description: Recover EDNA identity on new device without old device — 50+ flower matches, 98% confidence, 15min observation, 3 attempts/24h rate limit
type: feature
---
## Recovery Mode (No Old Device Needed)

### How It Works
1. User goes to /recovery on any new device
2. Plays with billiard ball for 15+ minutes
3. System generates 50+ Chladni flowers from behavior
4. Server searches ALL stored flower vaults for matching identity
5. 50+ flowers at 98%+ confidence → identity recovered
6. New device auto-paired via setDeviceGenesisLock

### Thresholds (10x stricter than normal login)
- Normal login: 5 flowers, 92% confidence, 45s
- Recovery: **50 flowers**, **98% confidence**, **15 minutes**
- Single flower match: 0.95 cosine similarity (same as login)

### Security
- Rate limit: 3 attempts per device per 24h (server-enforced)
- All attempts logged in `recovery_attempts` table
- No password, seed phrase, or old device required
- Behavioral biometrics ARE the key

### Server-Side Flower Sync
- Every flower generated during normal login auto-syncs to `chladni_flower_vault` DB table
- Fire-and-forget via `chladni-recovery` edge function (mode: "sync")
- Upsert by (identity_hash, flower_id) — no duplicates

### Files
- `src/pages/Recovery.tsx` — Recovery UI with progress bars
- `supabase/functions/chladni-recovery/index.ts` — Edge function (sync/search/rate-check)
- `src/lib/chladni-recognition.ts` — Auto-sync in storeFlower()
- Route: `/recovery` (public, no auth required)

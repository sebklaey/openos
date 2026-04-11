---
name: Paired devices unified wallet & identity
description: Paired devices share one unified EDNA identity AND one merged wallet — all tokens consolidated, one EDNA ID, DB-synced cross-device
type: feature
---
## Architecture
- **Identity propagation**: On `acceptPairing`, secondary device adopts the primary's `openos_identity_hash` + Genesis Lock EDNA name
- **DB is source of truth**: `useWeb4Sync` provides DB-backed tokens, balances, stakes, orders — identical on all paired devices
- **Wallet display**: Web4Hub reads from `useWeb4Sync` (DB) for cross-device synced balances, not localStorage
- **Staking**: Stake/unstake goes through `web4-sync` edge function → DB → Realtime → all devices see same state
- **Vector sync**: Every 60s, devices push EDNA vectors → merged on server → applied locally
- **Wallet merge**: `mergeWalletsForPairedDevices` transfers localStorage tokens to canonical identity (rate-limited 5min)
- **Genesis Lock sync**: When identity unifies, Genesis Lock ednaName is updated to prevent auto-login failures

## Key files
- `src/components/DevicePairing.tsx` — acceptPairing stores canonical identity_hash
- `src/pages/Web4Hub.tsx` — uses useWeb4Sync for DB-backed display
- `src/hooks/useWeb4Sync.ts` — Realtime DB subscriptions for tokens/balances/stakes
- `src/hooks/useEdna.ts` — vector sync + wallet merge + Genesis Lock update
- `src/lib/paired-vector-sync.ts` — push/pull vectors, unify EDNA ID, merge wallets
- `supabase/functions/device-pairing/index.ts` — returns canonical_identity_hash on accept
- `supabase/functions/web4-sync/index.ts` — handles stake/unstake mutations via DB

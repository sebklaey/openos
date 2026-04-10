---
name: Web4 Realtime Sync System
description: DB-backed Web4 state with Realtime sync — all users see same tokens, balances, orders globally. Edge Function validates mutations, Supabase Realtime broadcasts.
type: feature
---
## Architecture

### 3-Layer Sync
1. **Canonical DB** — web4_tokens, web4_balances, web4_orders, web4_transfers, web4_staking, web4_state_log
2. **Edge Function** `web4-sync` — validates mutations, signs via system wallet, writes to DB
3. **Supabase Realtime** — broadcasts changes to all connected clients instantly

### Mutation Flow
Client → web4-sync Edge Function → DB write → Realtime broadcast → all clients update

### Tables
- `web4_tokens` — token registry (symbol unique)
- `web4_balances` — per-identity balances (identity_hash + symbol unique)
- `web4_orders` — exchange order book
- `web4_transfers` — transfer history
- `web4_staking` — staking positions
- `web4_state_log` — append-only audit trail

### RLS
- Public read on all tables (Web4 is transparent)
- Service role write only (mutations go through Edge Function)

### Client Hook
- `src/hooks/useWeb4Sync.ts` — subscribes to Realtime, provides mutation methods
- Auto-migrates localStorage → DB on first use
- localStorage remains as fast cache, DB is source of truth

### Supported Mutations
create-token, mint, transfer, seal, place-order, cancel-order, stake, unstake, sync-local

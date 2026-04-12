---
name: Web4 DB-first Realtime Sync
description: Web4 state lives in DB, synced to all users via Supabase Realtime. No localStorage for token state. Mutations go through Edge Function only.
type: constraint
---
Web4 token balances, orders, staking, and all Hub state MUST come from the Supabase DB via Realtime subscriptions.

Why: The user explicitly requires universal realtime consistency across 5M+ users — all users must see identical state instantly.

How to apply:
- All reads from DB via useWeb4Sync hook
- All writes through web4-sync Edge Function → DB → Realtime broadcast
- No localStorage as source of truth for any Web4 state
- Supabase Realtime pushes changes to all connected clients (<50ms)

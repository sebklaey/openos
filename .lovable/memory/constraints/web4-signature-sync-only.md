---
name: Web4 signature sync only
description: Web4 token balances and exchange state must use the system-wallet/signature path only, never DB-backed balance syncing.
type: constraint
---
Never use database-backed balance syncing or DB fallback for Web4 token balances, wallet balances, pool balances, or exchange balance checks.

Why: the user explicitly requires instant system-wallet/signature-driven updates and rejects DB latency for token state.

How to apply: keep balance reads on the signature/system-wallet path, update UI labels accordingly, and avoid reintroducing DB-seeded local balance caches.

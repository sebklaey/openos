---
name: NSA CNSA 2.0 Post-Quantum Crypto + Identity Lock
description: SHA-512, AES-256-GCM, HMAC-SHA-512 across all modules. CNSA 2.0 identity lock blocks ALL signatures if user not recognized — works at genesis AND developer account level, NOT certificate-dependent.
type: feature
---
## CNSA 2.0 Identity Lock

Enforced in `src/lib/gasless-text.ts` at `storeHash()` — the ONLY entry point for ALL signature operations.

### Gate Logic — Multi-Level (NOT certificate-dependent)
1. **Path 1 — Genesis Lock**: `openos-genesis-lock` (epoch=2) + `openos_identity_hash` (valid hash)
2. **Path 2 — Beta Developer Session**: `openos-developer-session` with authenticated=true + userId
3. **Path 3 — Supabase Auth**: Any `sb-*-auth-token` in localStorage with valid user
4. If ALL paths fail → ALL signatures BLOCKED
5. This is BY DESIGN — chain-level enforcement, not UI

### Access Levels
- `genesis` — crystallized identity, highest trust
- `developer` — authenticated beta account, full Web4 access
- `none` — locked, no signatures possible

### Exported Functions
- `isIdentityRecognized()` — boolean gate check (all paths)
- `getCnsaLockStatus()` — detailed status with accessLevel, reason
- `setDeveloperSession(userId)` — activate developer access after login
- `clearDeveloperSession()` — deactivate on logout

## Crypto Primitives
- SHA-512 for integrity hashes
- AES-256-GCM for encrypted envelopes
- HMAC-SHA-512 for authentication codes
- Hash-based signatures across all modules

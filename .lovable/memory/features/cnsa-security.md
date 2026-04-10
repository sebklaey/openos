---
name: NSA CNSA 2.0 Post-Quantum Crypto + Identity Lock
description: SHA-512, AES-256-GCM, HMAC-SHA-512 across all modules. CNSA 2.0 identity lock blocks ALL signatures if device user not recognized — enforced at chain level in storeHash.
type: feature
---
## CNSA 2.0 Identity Lock (NEW)

Enforced in `src/lib/gasless-text.ts` at `storeHash()` — the ONLY entry point for ALL signature operations.

### Gate Logic
1. Check `openos-genesis-lock` in localStorage — must exist with epoch=2
2. Check `openos_identity_hash` — must exist and be valid (not "0x0000", length ≥ 10)
3. If EITHER is missing → ALL signatures BLOCKED → entire Web4 chain is frozen for that user
4. This is BY DESIGN — not a UI check, not middleware, but chain-level enforcement

### Exported Functions
- `isIdentityRecognized()` — boolean gate check
- `getCnsaLockStatus()` — detailed status with reason, hasGenesis, hasIdentity

### What Gets Blocked
- Token creation, minting, transfers (W20/W721/W1155)
- Smart contract deploy, execute
- Domain registration
- Pool creation, swaps
- Bitcoin mining
- Hash chain writes
- ALL signature-based operations

## Crypto Primitives
- SHA-512 for integrity hashes
- AES-256-GCM for encrypted envelopes
- HMAC-SHA-512 for authentication codes
- Hash-based signatures across all modules

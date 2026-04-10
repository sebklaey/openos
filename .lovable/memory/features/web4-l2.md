---
name: Web4 Layer 2 SmartContract.hash System
description: L2 signature-chain smart contracts — state machines executed client-side, every transition EIP-712 signed, state roots anchored to L1 gasless signature chain
type: feature
---
## Architecture

### L1 — Signature Chain (GaslessText)
- EIP-712 signatures linked cryptographically — immutable chain
- Zero gas, zero cost, works offline for verification

### L2 — Contract Layer
- Smart contracts = typed state machines with conditions + transitions
- Every state change signed via sign-identity Edge Function
- State roots anchored to L1 every 10 transitions
- Client-side validation — no miners needed

### Files
- `src/lib/web4-l2.ts` — Core engine: register, deploy, execute, verify
- `src/pages/ContractDeployer.tsx` — UI at `/contracts`

### Built-in Templates
1. **Identity Verification** — Multi-step EDNA/Presence/Waldo verification
2. **Signature Escrow** — Two-party escrow via signature proofs
3. **Supply Chain Proof** — Product origin tracking through linked signatures

### Future
- Web4 Wallet (not yet built)
- OSHASH Coin from EDNA signature-chain (claimable)

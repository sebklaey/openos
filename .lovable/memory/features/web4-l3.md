---
name: Web4 Layer 3 Application Layer
description: L3 on signature chain — liquidity pools (Uniswap V2/V4), hash.domain ENS, recursive state snapshots bundling L2 contracts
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

### L3 — Application Layer (NEW)
- **Liquidity Pools**: Uniswap V2 constant-product AMM (x·y=k) on signatures
  - V4 "Hooks" = conditional signatures (identity check, fee override, time lock)
  - Zero gas, zero cost, every swap signed and anchored
- **hash.domain**: Web4 ENS equivalent
  - Genesis signature = proof of ownership
  - Records (website, avatar, balance) = linked follow-up signatures
  - Transfer via signed proof chain
- **Recursive State Snapshots**: Bundle thousands of L2 state changes into one L1 anchor
  - Like recursive ZK-proofs but gasless
  - Enables high-frequency apps (gaming, trading)

### Files
- `src/lib/web4-l3.ts` — Core engine: domains, pools, snapshots
- `src/pages/Web4Exchange.tsx` — UI at `/exchange`

### Future
- Web4 Wallet (not yet built)
- OSHASH Coin claimable from EDNA signature-chain
- Cross-pool routing (multi-hop swaps)
- .hash domain marketplace

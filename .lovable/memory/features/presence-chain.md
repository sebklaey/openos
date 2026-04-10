---
name: Proof-of-Continuous-Presence Chain + Dual-System Architecture
description: System 1 (EDNA) detects humans, System 2 (Presence Chain) signs proofs into chain. Master Login requires both. Waldo breaks chain on user switch.
type: feature
---
## Dual-System Identity Architecture

### System 1 — EDNA (Detection & Recognition)
- Behavioral fingerprinting, Waldo-Guard, identity matching
- Feeds signals, matchScore, waldoCertainty into System 2
- Files: `src/hooks/useEdna.ts`, `src/lib/identity.ts`, `src/lib/adversarial-waldo.ts`

### System 2 — Presence Chain (Signing & Proof)
- Interaction-based blockchain, each block = hash(prevHash + deviceId + humanProofHash)
- Signs every 3s during active interaction, pauses on idle (15s timeout)
- EDNA proof hash embedded in every block (System 1 → System 2 bridge)
- Waldo user-switch → `breakChain()` — permanent break
- Files: `src/lib/presence-chain.ts`, `src/hooks/usePresenceChain.ts`

### Bridge (GlobalVerificationProvider)
- `feedFromSystem1()` called every EDNA poll cycle
- Passes signals, events, elapsed, waldoCertainty, waldoPaused, matchScore
- Waldo pause automatically breaks Presence Chain

### Master Login — Genesis Moment C
- `masterLogin()` requires BOTH systems:
  1. System 1: waldoCertainty > 0.90 AND matchScore > 0.75 AND !waldoPaused
  2. System 2: chain intact (all blocks linked, no breaks, same device)
- Confidence = √(min(waldo, match) × chainValid)
- Authorization threshold: combinedConfidence > 0.85
- Every login attempt signed to EIP-712 ledger

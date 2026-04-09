---
name: Genesis Protocol v2 — 3-Cycle with C/B/A Certificates
description: 3 independent cycles, each awarding a Genesis certificate (C→B→A), cross-cycle verification for Standard A
type: feature
---

## Genesis Protocol v2 — 3 Certificates

Each cycle completion awards a **Genesis Certificate**:
- **Cycle 1 → Standard C** (Basis-Identität) — Bronze
- **Cycle 2 → Standard B** (Verifizierte Identität) — Silver/Blue
- **Cycle 3 → Standard A** (Absolute Identität) — Green/Platinum

### Per-Cycle Phases
1. Collection (30+ visits/days)
2. Recognition (50+, >85% match)
3. Deepening (100+, variance envelope)
4. Stabilization (150+/170+ days, <0.5% drift)
5. Cycle-Complete (170+, ≥99.99%)

### Total: ~510 visits over ~510+ days (~1.5 years)

### Certificate Data
Each `GenesisCertificate` stores: standard, cycleNumber, awardedAt, confidence, totalVisits, uniqueDays, identityVector, checkpointHash.

### State Fields
- `certificates: GenesisCertificate[]` — earned certificates
- `currentStandard: CertificateStandard | null` — highest earned (C, B, or A)
- `postGenesis` — continuous refinement after Standard A

### Files
- `src/lib/genesis-protocol.ts` — 3-cycle engine with certificates
- `src/components/GenesisCalendar.tsx` — Visual calendar with certificate badges
- `src/hooks/useEdna.ts` — Auto-records visits, tracks open time

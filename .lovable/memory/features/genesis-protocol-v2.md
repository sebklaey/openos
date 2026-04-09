---
name: Genesis Protocol v2 — 3-Cycle Absolute Certainty
description: 5-phase identity maturation repeated 3 TIMES independently, all must match at 99.99% cross-cycle before Genesis is unlocked
type: feature
---

## Genesis Protocol v2 — 3 Cycles

The entire 5-phase analysis is repeated **3 times from scratch**. All 3 cycles must:
1. Independently reach 99.99% confidence (170+ visits, 170+ days each)
2. Produce the SAME identity vector (cross-cycle cosine similarity ≥ 0.9999)

Only then is the true Genesis moment unlocked.

### Per-Cycle Phases
1. Collection (30+ visits/days)
2. Recognition (50+, >85% match)
3. Deepening (100+, variance envelope)
4. Stabilization (150+/170+ days, <0.5% drift)
5. Cycle-Complete (170+, ≥99.99%)

### Total: ~510 visits over ~510+ days (~1.5 years)

### Key additions
- `GenesisProtocolState.cycles[]` — 3 independent CycleState objects
- `crossCycleMatch` — min cosine similarity between all 3 final vectors
- `totalTimeOpenMs` — tracks how long the app has been open (10s interval)
- `formatOpenTime()` — displays days/hours/minutes
- Calendar shows 3 cycle progress bars + cross-cycle verification status
- Genesis button gated by `isGenesisReady` (all 3 cycles + cross-match)

### Files
- `src/lib/genesis-protocol.ts` — 3-cycle engine
- `src/components/GenesisCalendar.tsx` — Visual calendar with cycle bars
- `src/hooks/useEdna.ts` — Auto-records visits, tracks open time

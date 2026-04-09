---
name: Adversarial Waldo — identity falsification game
description: 4th track: system actively tries to disprove identity 3x/day, 5 attack strategies, Bayesian certainty accumulation
type: feature
---

## Adversarial Waldo — "Wette, dass er es NICHT ist"

4th identity verification track running during 1.5-year Genesis phase.

### Concept
System acts as adversary — actively tries to PROVE it's a different person.
Only concedes when mathematically impossible to deny same identity (≥99.99%).

### 5 Attack Strategies
1. **Micro-Drift** — vectors drifted beyond historical envelope?
2. **Temporal Anomaly** — reaction timing deviates from baseline?
3. **Frequency Spectrum Shift** — Chladni mode distribution changed?
4. **Behavioral Discontinuity** — sudden jumps in interaction patterns?
5. **Cross-Signal Decorrelation** — EDNA/Chladni/Psycho signals disagree?

### Schedule
- 3 rounds per session per day
- Auto-triggered with random jitter (45s+ between rounds)
- Manual trigger also available

### Files
- `src/lib/adversarial-waldo.ts` — Engine with 5 attack strategies + Bayesian certainty
- `src/components/AdversarialWaldo.tsx` — UI with animated attack visualization

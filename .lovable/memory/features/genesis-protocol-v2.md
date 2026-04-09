---
name: Genesis Protocol v2 — Absolute Certainty
description: 5-phase identity maturation over 170+ days/visits before Genesis moment is allowed — collection, recognition, deepening, stabilization, genesis-ready
type: feature
---

## Genesis Protocol v2

Genesis moment is BLOCKED until the system achieves 99.99% recognition confidence over 170+ unique days and 170+ visits.

### 5 Phases
1. **Collection** (Day 1–30, 30+ visits): Raw behavioral data gathering
2. **Recognition** (Day 30–50, 50+ visits): Testing re-recognition, >85% match rate
3. **Deepening** (Day 50–100, 100+ visits): Building variance envelope across states (tired, stressed, relaxed)
4. **Stabilization** (Day 100–170, 150+ visits): Drift <0.5%, consistency >99.99%
5. **Genesis Ready** (170+ days, 170+ visits): ≥99.99% confidence → Genesis unlocked

### Key files
- `src/lib/genesis-protocol.ts` — Engine: recordVisit(), variance envelope, confidence calculation, phase determination
- `src/components/GenesisCalendar.tsx` — Live heatmap calendar + phase timeline + estimated genesis date
- `src/hooks/useEdna.ts` — Auto-records visits on crystallization, exposes `genesisProtocol` state
- `src/pages/Index.tsx` — Shows calendar, gates Genesis button behind `genesis-ready` phase

### Features
- **Variance Envelope**: Mean + StdDev + Min/Max per signal across all visits
- **Confidence Decay**: >30 days absent → confidence decays slowly
- **Adversarial Resistance**: Too-perfect consistency = penalized (bots detected)
- **CNSA Checkpoints**: Phase transitions signed via SHA-512 + GaslessText
- **User does nothing**: Just keep app open, system collects in background

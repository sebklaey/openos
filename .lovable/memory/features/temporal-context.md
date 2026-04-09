---
name: Temporal Context Analysis — Track 5
description: 5th identity strand detecting daily patterns, mood drift, behavioral contexts (home/work/transit/outdoor), generating 3x/week rapports for ePsychogram
type: feature
---

## Track 5 — Temporal Context Analysis

### Purpose
Detects behavioral context shifts and mood drift over 1.5 years. Generates psychiatrist rapports 3x/week for the ePsychogram to integrate.

### Context Detection (5 categories)
- **Home** — relaxed interaction, evening/night hours
- **Work** — high typing cadence, business hours
- **Transit** — short bursts, high scroll, low interaction
- **Outdoor** — very low interaction, sporadic
- **Unknown** — insufficient data

### Mood Vector (5D)
energy, focus, stress, calmness, engagement — all 0-1

### Weekly Rapports (3x/week)
- Mood trend: improving/stable/declining/volatile
- Dominant contexts, stress indicators, behavioral shifts
- Track fusion score (all 4 tracks agreement)
- Recommendations for ePsychogram psychiatrist

### Files
- `src/lib/temporal-context.ts` — Engine: context detection, mood computation, rapport generation
- `src/components/TemporalContext.tsx` — UI: mood bars, context distribution, rapport display

### Data Storage
- localStorage `openos-temporal-context` — keeps last 550 days (~1.5 years)
- DailyProfiles with snapshots, mood curves, context transitions
- MoodDriftHistory, contextPatterns, weeklyRapports

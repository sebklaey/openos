# EDNA — Behavioral Identity Protocol

> **Passwordless identity verification through behavioral cymatics.**
> Your behavior IS your key. No passwords. No CAPTCHAs. No tracking.

[![License: BSL 1.1](https://img.shields.io/badge/License-BSL%201.1-blue.svg)](#license)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB.svg)](https://reactjs.org/)

---

## Table of Contents

- [Overview](#overview)
- [Live Demo](#live-demo)
- [Architecture](#architecture)
- [The 15 Behavioral Signals](#the-15-behavioral-signals)
- [Identity Crystallization](#identity-crystallization)
- [Cross-Device Matching](#cross-device-matching)
- [Chladni Cymatics Visualization](#chladni-cymatics-visualization)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Licensing](#licensing)
- [Legal](#legal)

---

## Overview

EDNA (Electronic DNA) is a behavioral biometric identity system that creates a unique, unforgeable digital identity from how you interact with a device — not what you type, but *how* you type. Not where you click, but *how* you move.

The system collects 15 behavioral signals in real-time, processes them entirely on-device, and produces a **behavioral fingerprint** visualized as a Chladni cymatics pattern — sand particles dancing on a vibrating plate, forming unique mathematical flower patterns.

### Key Properties

- **Zero-knowledge**: No data leaves the device. All analysis is local.
- **Passwordless**: Your behavior is your credential.
- **Unforgeable**: Behavioral patterns cannot be replicated by bots.
- **Cross-device**: Recognizes you across different devices via behavioral similarity.
- **Privacy-first**: No cookies, no tracking pixels, no server-side storage.

---

## Live Demo

Open `demo/index.html` in any modern browser, or visit the hosted demo:

→ **[Live Demo](https://id-preview--3ce62c08-130d-4d6d-a30d-3e3c494cd605.lovable.app)**

The demo includes:
- Social media feed with real-time human-proof scores
- Live Chladni particle simulation
- Identity crystallization checklist
- Persistent identity vault (localStorage)

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    BROWSER (Client)                  │
│                                                      │
│  ┌──────────┐    ┌──────────┐    ┌────────────────┐ │
│  │  edna.js  │───▶│ useEdna  │───▶│  UI Components │ │
│  │  Engine   │    │  Hook    │    │                │ │
│  │          │    │          │    │ • Feed         │ │
│  │ 15 Signal│    │ Crystal- │    │ • E-Identity   │ │
│  │ Collectors│   │ lization │    │ • Chladni Viz  │ │
│  │          │    │ Logic    │    │ • Signal Grid  │ │
│  └──────────┘    └──────────┘    └────────────────┘ │
│       │               │                              │
│       ▼               ▼                              │
│  ┌──────────┐    ┌──────────┐                       │
│  │ Chladni  │    │ Identity │                       │
│  │ Modes &  │    │ Vault    │                       │
│  │ Force    │    │ (local-  │                       │
│  │ Field    │    │ Storage) │                       │
│  └──────────┘    └──────────┘                       │
│                                                      │
│  ────────── NOTHING LEAVES THE DEVICE ──────────    │
└─────────────────────────────────────────────────────┘
```

### Data Flow

1. **Collection** → `edna.js` attaches passive event listeners (mouse, keyboard, touch, scroll, gyroscope)
2. **Analysis** → Each of 15 signal analyzers produces a confidence score (0–1)
3. **Vectorization** → Signals are combined into a weighted identity vector
4. **Crystallization** → System monitors stability over time through 4 phases
5. **Visualization** → Behavioral data drives Chladni mode parameters → particle simulation
6. **Persistence** → Crystallized identity stored in localStorage vault

---

## The 15 Behavioral Signals

| # | Signal | Key | Weight | Description |
|---|--------|-----|--------|-------------|
| 1 | **Timing Distribution** | `timingDistribution` | 3.0 | Statistical distribution of inter-event timing. Humans show natural variance; bots are uniform. |
| 2 | **Timing Entropy** | `timingEntropy` | 3.0 | Shannon entropy of timing intervals. High entropy = organic behavior. |
| 3 | **Autocorrelation** | `autocorrelation` | 2.5 | Self-similarity in timing patterns. Humans have rhythmic micro-patterns. |
| 4 | **Natural Drift** | `naturalDrift` | 2.5 | Slow changes in behavior over time. Humans fatigue and adjust; bots don't. |
| 5 | **Corrections** | `corrections` | 2.5 | Backspace, undo, hesitation patterns. Uniquely human. |
| 6 | **Typing Bursts** | `typingBursts` | 2.5 | Burst-pause patterns in keystroke timing. Reflects thought process. |
| 7 | **Event Rate** | `eventRate` | 2.0 | Overall interaction frequency and variation over time. |
| 8 | **Speed Variation** | `speedVariation` | 2.0 | Mouse/touch movement speed variance. Humans show natural acceleration curves. |
| 9 | **Scroll Behavior** | `scrollBehavior` | 1.5 | Scroll depth, speed, pauses. Reading vs. scanning patterns. |
| 10 | **Reading Pauses** | `readingPauses` | 1.5 | Duration and frequency of idle periods. Reflects comprehension. |
| 11 | **Path Curvature** | `pathCurvature` | 1.0 | Mouse/touch path geometry. Humans produce curved, imperfect paths. |
| 12 | **Click Duration** | `clickDuration` | 1.0 | Time between mousedown/touchstart and release. Varies by intent. |
| 13 | **Interaction Map** | `interactionMap` | 0.8 | Spatial distribution of all interactions across the viewport. |
| 14 | **Contact Area** | `contactArea` | 0.3 | Touch contact size variation (mobile). Reflects finger pressure changes. |
| 15 | **Device Motion** | `deviceMotion` | 0.3 | Accelerometer/gyroscope data (mobile). Natural hand tremor patterns. |

### Signal Classification

- **CORE signals** (weight ≥ 2.0): `timingDistribution`, `timingEntropy`, `autocorrelation`, `naturalDrift`, `corrections`, `typingBursts`, `eventRate`, `speedVariation`
- **Device signals** (weight < 2.0): `scrollBehavior`, `readingPauses`, `pathCurvature`, `clickDuration`, `interactionMap`, `contactArea`, `deviceMotion`

### Weighted Vector

The identity vector is computed as:

```
vector[i] = signalConfidence[i] × signalWeight[i]
```

This produces a 15-dimensional weighted vector used for cosine similarity matching.

---

## Identity Crystallization

Identity crystallization is a 4-phase process that ensures behavioral patterns are genuine and stable before locking an identity.

### Phase Diagram

```
COLLECTING ──▶ FORMING ──▶ STABILIZING ──▶ CRYSTALLIZED
   (red)       (amber)      (blue)          (green)
```

### Phase Transitions

| Phase | Condition | Description |
|-------|-----------|-------------|
| **Collecting** | Default start state | Gathering raw behavioral events |
| **Forming** | `events ≥ 50` AND `signals ≥ 4` | Enough data to begin pattern analysis |
| **Stabilizing** | `time ≥ 45s` AND `events ≥ 200` AND `activeSignals ≥ 8` | Pattern emerging, monitoring stability |
| **Crystallized** | All 6 requirements met | Identity locked and named |

### Crystallization Requirements

All 6 conditions must be met simultaneously:

| Requirement | Threshold | Description |
|-------------|-----------|-------------|
| Time | ≥ 45 seconds | Minimum observation period |
| Events | ≥ 200 | Minimum total interaction events |
| Active Signals | ≥ 8 of 15 | Signals with confidence > 0.35 |
| Core Signals | ≥ 5 of 8 | Core signals with confidence > 0.45 |
| Mean Confidence | ≥ 55% | Average confidence across all active signals |
| Stability | 8 consecutive snapshots ≥ 97% similarity | Pattern must be stable over time |

### Name Generation

Upon crystallization, a permanent name is derived deterministically from the behavioral vector:

```
name = PREFIX[hash % 30] + SUFFIX[(hash / 30) % 30] + "_" + (hash % 900 + 100)
```

Example: `EchoWeaver_742`, `NyxForge_318`, `PrismBloom_561`

The name is **deterministic** — the same behavioral pattern always produces the same name.

---

## Cross-Device Matching

EDNA can recognize the same person across different devices using cosine similarity between behavioral vectors.

### Matching Thresholds

| Match Type | Threshold | Description |
|------------|-----------|-------------|
| **Same-device** | ≥ 93% | Returning on the same device/browser |
| **Cross-device** | ≥ 85% | Different device, same behavioral pattern |

### Algorithm

```
similarity = (A · B) / (||A|| × ||B||)
```

Where A and B are weighted behavioral vectors.

### Vector Evolution

On recognition, the stored vector is updated via exponential moving average:

```
stored = stored × 0.7 + current × 0.3
```

This allows the identity to slowly adapt while maintaining stability.

---

## Chladni Cymatics Visualization

The behavioral data is visualized as a **Chladni plate** — a physical phenomenon where sand on a vibrating metal plate collects at nodal lines, forming geometric patterns.

### Mathematical Model

The Chladni function for a square plate:

```
f(x, y) = Σ aᵢ × [cos(nᵢx + pᵢ)cos(mᵢy) - cos(mᵢx)cos(nᵢy + pᵢ)]
```

Where for each mode `i`:
- `n`, `m`: mode numbers (derived from behavioral signals)
- `a`: amplitude (signal confidence)
- `p`: phase offset (signal-specific)

### Particle Physics

1,500 particles simulate sand grains on the vibrating plate:

1. **Force field**: A 64×64 grid stores the gradient of f², directing particles toward nodal lines
2. **Force application**: `F = -f(x,y) × ∇f(x,y)` — particles move toward zeros of the function
3. **Damping**: `velocity *= 0.88` — sand settles at node lines
4. **Micro-vibration**: Tiny random perturbation keeps the simulation alive

The result: particles accumulate at the mathematical node lines, forming flower-like geometric patterns unique to each person's behavioral profile.

---

## Getting Started

### Prerequisites

- Node.js 18+ or Bun
- npm, yarn, or bun

### Installation

```bash
git clone https://github.com/YOUR_USERNAME/edna-identity.git
cd edna-identity
npm install
npm run dev
```

### Build

```bash
npm run build
```

### Standalone Demo

Open `demo/index.html` directly in a browser — no build step required.

### Standalone Engine

Use `src/edna-engine.js` as a drop-in script for any website:

```html
<script src="edna-engine.js"></script>
<script>
  const edna = new EDNA();
  edna.observe(document);
  
  setInterval(() => {
    const proof = edna.getHumanProof();
    console.log(proof.confidence, proof.classification);
  }, 1000);
</script>
```

---

## Project Structure

```
├── public/
│   └── edna.js              # Core EDNA engine (production build)
├── src/
│   ├── edna-engine.js        # Standalone engine with JSDoc documentation
│   ├── edna-social-mvp.jsx   # Complete React MVP component
│   ├── components/
│   │   ├── ChladniVisualizer.tsx   # Particle physics simulation
│   │   ├── CrystallizationStatus.tsx # Phase progress checklist
│   │   ├── HumanProofBadge.tsx     # Confidence score display
│   │   ├── IdentityBanner.tsx      # Identity recognition banner
│   │   ├── PostCard.tsx            # Social feed post with human score
│   │   └── SignalGrid.tsx          # Live signal analysis grid
│   ├── hooks/
│   │   └── useEdna.ts        # React hook for EDNA integration
│   ├── lib/
│   │   └── identity.ts       # Identity crystallization logic
│   └── pages/
│       └── Index.tsx          # Main application page
├── demo/
│   └── index.html            # Standalone GitHub Pages demo
├── LICENSE                   # Business Source License 1.1
└── README.md                 # This file
```

---

## API Reference

### EDNA Engine

```javascript
const edna = new EDNA();
edna.observe(document);

// Get human proof result
const proof = edna.getHumanProof();
// → { confidence: 0.87, classification: "likely_human", signals: {...}, hash: "a3f2...", events: 342, elapsed: 67.2 }

// Get Chladni visualization modes
const modes = edna.getModes();
// → [{ n: 3, m: 5, a: 0.8, p: 1.2 }, ...]

// Get precomputed force field
const field = edna.getForceField();
// → { fx: Float32Array, fy: Float32Array, res: 64 }

// Cleanup
edna.destroy();
```

### Identity System

```typescript
import { resolveIdentity, getWeightedVector, loadVault } from './lib/identity';

// Check identity
const weighted = getWeightedVector(signals);
const result = resolveIdentity(signals, weighted);
// → { state: "recognized", name: "EchoWeaver_742", matchScore: 0.95, matchType: "same-device", knownCount: 3 }
```

---

## Licensing

### Business Source License 1.1 (BSL 1.1)

EDNA is licensed under the **Business Source License 1.1** — the same license used by MariaDB, CockroachDB, Sentry, and HashiCorp.

#### What this means:

| Use Case | Allowed? | Details |
|----------|----------|---------|
| **Personal / Research / Education** | ✅ Free | Use, modify, study freely |
| **Internal business use** | ✅ Free | Use within your organization |
| **Open-source contribution** | ✅ Free | Fork, contribute, improve |
| **Commercial product** (embedding EDNA) | ❌ License required | Contact for commercial license |
| **SaaS / API service** using EDNA | ❌ License required | Contact for commercial license |
| **Reselling / white-labeling** | ❌ License required | Contact for commercial license |

#### Commercial Licensing Tiers

| Tier | Price | Includes |
|------|-------|----------|
| **Startup** | Contact for pricing | Up to 10K MAU, single product |
| **Business** | Contact for pricing | Up to 100K MAU, multiple products |
| **Enterprise** | Contact for pricing | Unlimited MAU, white-label rights, priority support |
| **OEM** | Contact for pricing | Redistribution rights, custom integration |

#### Change Date

After **4 years** from each version's release date, that version automatically converts to **Apache 2.0** (fully open-source, including commercial use).

**Contact**: Sebastian Klaey — [Licensing Inquiry](mailto:licensing@edna-protocol.com)

---

## Legal

### Intellectual Property

EDNA (Electronic DNA) behavioral identity protocol, including:
- The 15-signal behavioral analysis framework
- The identity crystallization algorithm
- The cymatics-based visualization system
- The cross-device behavioral matching system

is the intellectual property of **Sebastian Klaey**.

### Patent Notice

The behavioral identity crystallization process and cross-device matching algorithm described herein may be subject to pending patent applications. Commercial use without a license may constitute infringement.

### Trademarks

"EDNA", "EDNA Protocol", "Electronic DNA", "Behavioral Cymatics", and the EDNA logo are trademarks of Sebastian Klaey. Use of these marks requires written permission.

### Warranty Disclaimer

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.

### Data Privacy

EDNA processes all behavioral data **exclusively on the client device**. No behavioral data, identity vectors, or personal information is transmitted to any server. The system is designed to be fully compliant with GDPR, CCPA, and similar privacy regulations by architecture — there is simply no server-side data to regulate.

### Third-Party Notices

- Built with [React](https://reactjs.org/) (MIT License)
- UI components from [shadcn/ui](https://ui.shadcn.com/) (MIT License)
- Styling with [Tailwind CSS](https://tailwindcss.com/) (MIT License)

---

<p align="center">
  <strong>EDNA-1 Protocol</strong> · Behavioral Identity · Zero-Knowledge · Privacy-First
  <br/>
  <em>Your behavior is your key.</em>
  <br/><br/>
  © 2024–2026 Sebastian Klaey. All rights reserved.
</p>

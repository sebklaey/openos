---
name: Device-independent E-DNA identity
description: Identity uses only 13 universal behavioral signals — no device-specific sensors (accelerometer, touch pressure, IP, screen size)
type: feature
---

## Device-Independent Identity Architecture

E-DNA identity is derived ONLY from universal behavioral biometrics that produce identical results on every device (PC, Mac, iPhone, Android).

### 13 Universal Signals
timingDistribution, timingEntropy, autocorrelation, naturalDrift, pathCurvature, speedVariation, scrollBehavior, clickDuration, readingPauses, interactionMap, corrections, typingBursts, eventRate

### Removed (device-dependent)
- `deviceMotion` — accelerometer, mobile-only, varies by hardware
- `contactArea` — touch pressure, not available on desktop, varies by device
- `motionCharacter` — derived from deviceMotion
- IP address / screen size — removed from hardware-dna.ts

### Single Match Threshold
- MATCH_THRESHOLD = 0.88 (unified, no same-device vs cross-device distinction)
- matchType is always "behavioral"

### Device detection is informational only
- Logged in `devices[]` array on StoredIdentity for metadata
- Never used in identity hash computation

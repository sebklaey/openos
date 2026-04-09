---
name: One Genesis Per Device
description: Only one genesis moment allowed per physical device — enforced via localStorage genesis lock + device fingerprint
type: feature
---
- ONE genesis per device, enforced in `src/lib/hardware-dna.ts` via `GENESIS_LOCK_KEY` in localStorage
- `getStableHardwareDNA()` creates a real device fingerprint (screen, GPU, cores, memory, canvas, touch points)
- `setDeviceGenesisLock(humanId, deviceHash)` called after successful genesis
- `isGenesisAllowed()` checked before every genesis attempt
- `getDeviceGenesisLock()` returns existing identity if device is locked
- GenesisButton shows locked state with existing identity hash when blocked
- Different users on different devices = OK
- Second genesis on same device = BLOCKED

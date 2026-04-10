---
name: Initial Genesis Auto-Ignition + One Per Device
description: First visit auto-fires genesis moment — device hash + EDNA → Web4 Dev Account, CNSA 2.0 unlocks instantly. One genesis per device enforced.
type: feature
---
## Initial Genesis Moment (Auto-Ignition)

When a new user arrives and is "unrecognized":
1. Device hash (hardware DNA) computed automatically
2. Human noise verification fires automatically
3. Genesis hash = fuse(deviceHash, noiseHash)
4. Identity anchored on-chain via GaslessText
5. `openos-genesis-lock` (epoch=2) + `openos_identity_hash` set in localStorage
6. CNSA 2.0 gate opens → all Web4 systems available immediately

### Key Points
- Auto-fires in `useBlockchainIdentity` when phase="unrecognized"
- No manual button click needed — user just opens the app
- ONE genesis per device enforced by hardware DNA lock
- Identity hash stored in `openos_identity_hash` at ALL genesis paths (initial, manual, verification)
- Full 3-cycle Genesis Protocol continues in background for C/B/A/A+ certificates

## Device Lock
- ONE genesis per device, enforced in `src/lib/hardware-dna.ts` via `GENESIS_LOCK_KEY`
- `getStableHardwareDNA()` creates device fingerprint (screen, GPU, cores, memory, canvas, touch)
- `setDeviceGenesisLock(humanId, deviceHash)` called after successful genesis
- `isGenesisAllowed()` checked before every genesis attempt
- Different users on different devices = OK
- Second genesis on same device = BLOCKED

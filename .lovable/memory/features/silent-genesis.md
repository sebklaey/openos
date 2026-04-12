---
name: Silent Genesis via Human Proof API
description: Every Human Proof API call auto-creates a genesis moment + EDNA signature chain for new users — pre-builds identity for post-beta Human Identity API launch
type: feature
---
## Silent Genesis

Every call to `verify-identity` (Human Proof API) now:

1. **New users**: Auto-creates genesis moment with EIP-712 signed certificate, first Chladni flower, web4_state_log entry
2. **Returning users**: Adds a new signed Chladni flower to the chain on every call → chain grows continuously
3. Runs in parallel with existing Genesis data collection — non-blocking

### Why
When Human Identity API launches post-beta, every user already has:
- A genesis moment ✓
- A grown EDNA signature chain ✓
- Multiple signed Chladni flowers ✓
- A ready-to-use identity ✓

### API Response
New `identity` field in response:
```json
{
  "identity": {
    "isNewIdentity": true/false,
    "chainLength": 42,
    "lastFlowerId": "0x...",
    "genesisSignature": "0x..." // only on first call
  }
}
```

### Input
`identity_signals.device_hash` (optional) — if provided, stores paired EDNA vector for cross-device recognition.

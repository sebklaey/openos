---
name: Chladni-Blumen Recognition System
description: Multi-match Chladni flower pattern keys for identity recognition — each session generates signed flowers, recognition requires multiple pattern matches like a puzzle
type: feature
---
## Architecture

### Chladni Flower Generation
- EDNA signals → Chladni modes (n,m,a,p) → 64-element fingerprint
- Each fingerprint signed via GaslessText (0 gas) + autoSign track "chladni"
- Generated every 15s by useEdna hook
- Stored in localStorage "chladni-flower-vault" per identity

### Multi-Match Recognition Puzzle (HARDENED)
- Single flower match threshold: **0.95** cosine similarity (was 0.92)
- MIN_MATCHES_FOR_RECOGNITION: **5** (was 3)
- Confidence formula: stricter — 5 matches=85%, 8=95%, 12+=99%
- Recognition requires ≥5 matched flowers AND ≥92% confidence (was 85%)
- **45-second minimum observation** before auto-login allowed
- Behavioral EDNA match threshold: **≥99.5%** (was 99%)
- Identity MATCH_THRESHOLD: **0.93** (was 0.88)
- MIN_FLOWERS_FOR_GENESIS: **5** (was 3)

### Genesis moved to /verify
- No auto-genesis overlay anymore
- 3-second button press at /verify triggers genesis
- GenesisIgnition component renders inline (not fixed overlay)
- useBlockchainIdentity sets phase "unrecognized" when no identity found

### Files
- `src/lib/chladni-recognition.ts` — Core: generate, sign, store, search, match
- `src/pages/Verify.tsx` — Genesis button + Chladni visualization
- `src/hooks/useEdna.ts` — Chladni flower generation every 15s
- `src/components/GlobalVerification.tsx` — Auto-login with observation timer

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

### Multi-Match Recognition Puzzle
- Single flower match threshold: 0.92 cosine similarity
- Confidence grows exponentially with matches:
  - 1 match = 40%, 3 = 85%, 5 = 95%, 8+ = 99.5%
- Like fingerprint minutiae: single not unique, many together = unmistakable
- Recognition requires ≥3 matched flowers AND ≥85% confidence

### Genesis moved to /verify
- No auto-genesis overlay anymore
- 3-second button press at /verify triggers genesis
- GenesisIgnition component renders inline (not fixed overlay)
- useBlockchainIdentity sets phase "unrecognized" when no identity found

### Files
- `src/lib/chladni-recognition.ts` — Core: generate, sign, store, search, match
- `src/pages/Verify.tsx` — Genesis button + Chladni visualization
- `src/hooks/useEdna.ts` — Chladni flower generation every 15s

---
name: Proof-of-Continuous-Presence Chain
description: Independent interaction-based blockchain proving same human on same device — 3s blocks during interaction, pauses on idle, breaks on user switch
type: feature
---
## Presence Chain — Eigenständiges System

Komplett unabhängig von EDNA. Eigenes Modul `src/lib/presence-chain.ts` + `src/hooks/usePresenceChain.ts`.

### Prinzip
- **Interaktionsbasiert**, nicht zeitbasiert
- Alle 3s während aktiver Interaktion wird ein Block signiert
- Block = hash(prevHash + deviceId + humanProofHash + timestamp + interactionGap)
- Bei Inaktivität (15s ohne Input): Chain **pausiert** (nicht gebrochen)
- Bei Wiederaufnahme: Chain wächst weiter WENN gleicher Mensch + gleiches Gerät
- Bei anderem Benutzer: Chain **bricht permanent**

### Login-Mechanismus
- Login = Chain-Integritätsprüfung: alle Blöcke verknüpft, keine Brüche
- `verifyChainIntegrity()` prüft jeden Block: Hash korrekt, prevHash korrekt, deviceId konstant
- 1.5 Jahre = ~15.7M Blöcke kryptografisch verknüpft

### Dateien
- `src/lib/presence-chain.ts` — Core: Block-Mining, Verifikation, Persistence
- `src/hooks/usePresenceChain.ts` — React Hook: 3s Loop, Idle-Detection, Status
- Integriert in `GlobalVerificationProvider` als `presenceChain`

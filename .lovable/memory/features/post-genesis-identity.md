---
name: Post-Genesis Living Identity
description: After Genesis, identity continues to evolve — exponential moving average refinement with decreasing adaptation rate
type: feature
---
- 1 Mensch + 1 Gerät = 1 Genesis-Moment = 1 Identität
- Selber Mensch kann MEHRERE Identitäten haben — 1 pro Gerät
- Nach Genesis: Identität ist LEBENDIG, nicht eingefroren
  - Jeder Besuch verfeinert den Identitäts-Vektor via Exponential Moving Average
  - Adaptationsrate sinkt logarithmisch: 5% anfangs → ~1% nach 1000 Besuchen → ~0.1% nach 100k
  - Drift-History trackt wie sich die Identität über Zeit verändert
  - Stabilitäts-Score zeigt wie konsistent die Identität ist
- `postGenesis` Objekt in `GenesisProtocolState`: identityVector, driftHistory, stabilityScore, adaptationRate
- `refinePostGenesis()` in genesis-protocol.ts — wird bei jedem recordVisit nach Genesis aufgerufen

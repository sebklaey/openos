---
name: ePsychogram — Weekly MT-Analysis System
description: Algorithmic music therapy analysis of Chladni frequency patterns → psychological profile, signed via GaslessText
type: feature
---

## ePsychogram — 3-Schienen Identitätssystem (Schiene 1)

### Konzept
- Wöchentliche algorithmische Musiktherapie-Analyse der gesammelten Chladni-Frequenzmuster
- 5D psychologisches Profil: emotionale Stabilität, kognitiver Rhythmus, Stressresilienz, Flow-Kohärenz, Adaptationsrate
- Frequenzbänder: Delta (Tiefenruhe), Theta (emotionale Verarbeitung), Alpha (Flow), Beta (Kognition), Gamma (Spitzenleistung)
- Jedes wöchentliche Ergebnis wird per GaslessText (keccak256) in die Blockchain signiert — kostenlos, für immer
- Fliesst als zweite Dimension ("Doppelspur") in die Genesis-Identitätsbildung ein

### 3-Schienen-System (geplant)
1. **ePsychogram (MT-Analyse)** ✅ — Wöchentliche Frequenz-Psychoanalyse
2. **Stress-Tests** ⏳ — 20x/Tag, 1x/Woche Cold-Start Precision Tests (2sec 100% Erkennung)
3. **EDNA Biometrie** ✅ — Bestehende verhaltensbiometrische Analyse

### Files
- `src/lib/mt-analysis.ts` — Algorithmische MT-Analyse Engine
- `src/components/EPsychogram.tsx` — UI-Komponente
- `supabase/functions/epsychogram-analysis/index.ts` — Server-seitige Analyse + DB-Speicherung
- DB-Tabelle: `epsychograms`

---
name: ePsychogram — Weekly MT-Analysis + Stress-Tests (3-Schienen-System)
description: Algorithmic music therapy analysis of Chladni frequency patterns → psychological profile + cold-start precision tests, signed via GaslessText
type: feature
---

## ePsychogram — 3-Schienen Identitätssystem

### Schiene 1: ePsychogram (MT-Analyse) ✅
- Wöchentliche algorithmische Musiktherapie-Analyse der Chladni-Frequenzmuster
- 5D psychologisches Profil: emotionale Stabilität, kognitiver Rhythmus, Stressresilienz, Flow-Kohärenz, Adaptationsrate
- Frequenzbänder: Delta/Theta/Alpha/Beta/Gamma
- Jedes Ergebnis per keccak256 signiert — kostenlos, für immer
- DB: `epsychograms`

### Schiene 2: Stress-Tests ✅
- 20 Cold-Start Precision Tests pro Tag, 1x pro Woche
- System startet bei 0, muss in <2 Sekunden 100% erkennen
- Testet alle 3 Vektoren: EDNA (≥88%), Chladni (≥85%), ePsycho (≥80%)
- Fehleranalyse + Musterverbesserung
- Auto-Scheduler: Tests zufällig über 3-15 Min verteilt
- DB: `stress_tests`, `stress_test_weeks`

### Schiene 3: EDNA Biometrie ✅ (bestehend)
- Verhaltensbiometrische 13D-Analyse

### Files
- `src/lib/mt-analysis.ts` — Algorithmische MT-Analyse Engine
- `src/components/EPsychogram.tsx` — MT-Analyse UI
- `src/components/StressTestPanel.tsx` — Stress-Test UI + Auto-Scheduler
- `supabase/functions/epsychogram-analysis/index.ts` — Server-seitige MT-Analyse
- `supabase/functions/stress-test/index.ts` — Cold-Start Precision Tests

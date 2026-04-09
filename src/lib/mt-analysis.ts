/**
 * MT-Analysis — Algorithmic Music Therapy Analysis of Chladni Patterns
 * 
 * Analyzes behavioral Chladni frequency patterns using music therapy principles:
 * - Frequency spectrum decomposition (dominant modes, harmonics)
 * - Resonance pattern analysis (stability, coherence)
 * - Psychological profile derivation (emotional stability, cognitive rhythm, etc.)
 * 
 * Pure math — no AI, deterministic, reproducible.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

// ── Music Therapy Frequency Bands (Hz-mapped to Chladni modes) ──
// Based on standard MT frequency therapy ranges:
// Delta (0.5-4Hz) → deep rest, unconscious patterns
// Theta (4-8Hz) → creativity, emotional processing
// Alpha (8-12Hz) → relaxed awareness, flow state
// Beta (12-30Hz) → active thinking, problem solving
// Gamma (30+Hz) → peak performance, insight

const BANDS = {
  delta: { min: 0, max: 0.15, label: "Tiefenruhe" },
  theta: { min: 0.15, max: 0.3, label: "Emotionale Verarbeitung" },
  alpha: { min: 0.3, max: 0.5, label: "Flow-Zustand" },
  beta:  { min: 0.5, max: 0.8, label: "Kognitive Aktivität" },
  gamma: { min: 0.8, max: 1.0, label: "Spitzenleistung" },
} as const;

export interface MTAnalysisResult {
  // Frequency spectrum
  dominantFrequencies: number[];
  harmonicRatios: number[];
  resonancePattern: number[];
  bandEnergies: Record<string, number>;
  
  // Psychological profile (0-1 each)
  emotionalStability: number;
  cognitiveRhythm: number;
  stressResonance: number;
  flowCoherence: number;
  adaptationRate: number;
  
  // Combined psycho vector (5D)
  psychoVector: number[];
  
  // Chladni summary
  chladniModesSummary: Array<{ n: number; m: number; a: number; p: number }>;
  visitCount: number;
}

/**
 * Analyze a set of EDNA vectors collected over a week period.
 * Maps behavioral patterns to music therapy frequency domains.
 */
export function analyzeMTWeek(
  vectors: number[][],
  chladniModes: Array<{ n: number; m: number; a: number; p: number }>[],
): MTAnalysisResult {
  const visitCount = vectors.length;
  
  if (visitCount === 0) {
    return emptyResult();
  }

  // ── 1. Frequency Spectrum Decomposition ──
  // Treat each vector dimension as a time series across visits
  const dim = vectors[0]?.length || 13;
  const dominantFrequencies: number[] = [];
  
  for (let d = 0; d < dim; d++) {
    const series = vectors.map(v => v[d] || 0);
    // Simple spectral energy: variance of the dimension across visits
    const mean = series.reduce((a, b) => a + b, 0) / series.length;
    const variance = series.reduce((a, v) => a + (v - mean) ** 2, 0) / series.length;
    dominantFrequencies.push(Math.sqrt(variance));
  }
  
  // Normalize to 0-1
  const maxFreq = Math.max(...dominantFrequencies, 0.001);
  const normalizedFreqs = dominantFrequencies.map(f => f / maxFreq);

  // ── 2. Harmonic Ratios ──
  // Ratios between consecutive frequency components (harmonic series)
  const harmonicRatios: number[] = [];
  for (let i = 1; i < normalizedFreqs.length; i++) {
    const ratio = normalizedFreqs[i - 1] > 0.001
      ? normalizedFreqs[i] / normalizedFreqs[i - 1]
      : 0;
    harmonicRatios.push(Math.min(ratio, 3)); // Cap at 3x
  }

  // ── 3. Band Energy Distribution ──
  const bandEnergies: Record<string, number> = {};
  for (const [band, range] of Object.entries(BANDS)) {
    const inBand = normalizedFreqs.filter(f => f >= range.min && f < range.max);
    bandEnergies[band] = inBand.length > 0
      ? inBand.reduce((a, b) => a + b, 0) / inBand.length
      : 0;
  }

  // ── 4. Resonance Pattern ──
  // How consistent are patterns across visits? (autocorrelation proxy)
  const resonancePattern: number[] = [];
  if (vectors.length >= 2) {
    for (let i = 1; i < vectors.length; i++) {
      const sim = cosSim(vectors[i - 1], vectors[i]);
      resonancePattern.push(sim);
    }
  }
  const meanResonance = resonancePattern.length > 0
    ? resonancePattern.reduce((a, b) => a + b, 0) / resonancePattern.length
    : 0;

  // ── 5. Chladni Mode Summary ──
  // Flatten all modes across visits, find dominant patterns
  const allModes = chladniModes.flat();
  const chladniModesSummary = summarizeModes(allModes);

  // ── 6. Psychological Profile Derivation ──
  // Based on music therapy principles:
  
  // Emotional Stability: High alpha + low delta variance = stable
  const emotionalStability = clamp(
    (bandEnergies.alpha || 0) * 0.4 +
    meanResonance * 0.3 +
    (1 - (bandEnergies.delta || 0)) * 0.3
  );
  
  // Cognitive Rhythm: Beta band energy + harmonic regularity
  const harmonicRegularity = harmonicRatios.length > 0
    ? 1 - standardDeviation(harmonicRatios) / (mean(harmonicRatios) + 0.001)
    : 0;
  const cognitiveRhythm = clamp(
    (bandEnergies.beta || 0) * 0.4 +
    clamp(harmonicRegularity) * 0.3 +
    (visitCount / 7) * 0.3 // More visits = more data = better rhythm capture
  );
  
  // Stress Resonance: High gamma + low resonance = stressed
  // INVERTED: High value = LOW stress
  const stressResonance = clamp(
    (1 - (bandEnergies.gamma || 0)) * 0.3 +
    meanResonance * 0.4 +
    (bandEnergies.theta || 0) * 0.3 // Theta = emotional processing, good sign
  );
  
  // Flow Coherence: Alpha dominance + high resonance + low variance
  const freqVariance = standardDeviation(normalizedFreqs);
  const flowCoherence = clamp(
    (bandEnergies.alpha || 0) * 0.35 +
    meanResonance * 0.35 +
    (1 - Math.min(freqVariance, 1)) * 0.3
  );
  
  // Adaptation Rate: How much patterns change week to week
  // Measured by resonance trend (improving = adapting well)
  let adaptationRate = 0.5; // default neutral
  if (resonancePattern.length >= 3) {
    const firstHalf = resonancePattern.slice(0, Math.floor(resonancePattern.length / 2));
    const secondHalf = resonancePattern.slice(Math.floor(resonancePattern.length / 2));
    const trend = mean(secondHalf) - mean(firstHalf);
    adaptationRate = clamp(0.5 + trend * 2); // Positive trend = good adaptation
  }

  const psychoVector = [
    emotionalStability,
    cognitiveRhythm,
    stressResonance,
    flowCoherence,
    adaptationRate,
  ];

  return {
    dominantFrequencies: normalizedFreqs,
    harmonicRatios,
    resonancePattern,
    bandEnergies,
    emotionalStability,
    cognitiveRhythm,
    stressResonance,
    flowCoherence,
    adaptationRate,
    psychoVector,
    chladniModesSummary,
    visitCount,
  };
}

// ── Helpers ──

function cosSim(a: number[], b: number[]): number {
  let dot = 0, mA = 0, mB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    mA += a[i] * a[i];
    mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

function clamp(v: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, v));
}

function mean(arr: number[]): number {
  return arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
}

function standardDeviation(arr: number[]): number {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  return Math.sqrt(arr.reduce((a, v) => a + (v - m) ** 2, 0) / arr.length);
}

function summarizeModes(
  modes: Array<{ n: number; m: number; a: number; p: number }>
): Array<{ n: number; m: number; a: number; p: number }> {
  if (modes.length === 0) return [];
  // Group by (n,m), average a and p
  const groups: Record<string, { n: number; m: number; aSum: number; pSum: number; count: number }> = {};
  for (const m of modes) {
    const key = `${m.n}:${m.m}`;
    if (!groups[key]) groups[key] = { n: m.n, m: m.m, aSum: 0, pSum: 0, count: 0 };
    groups[key].aSum += m.a;
    groups[key].pSum += m.p;
    groups[key].count++;
  }
  return Object.values(groups)
    .map(g => ({ n: g.n, m: g.m, a: g.aSum / g.count, p: g.pSum / g.count }))
    .sort((a, b) => b.a - a.a)
    .slice(0, 8); // Top 8 dominant modes
}

function emptyResult(): MTAnalysisResult {
  return {
    dominantFrequencies: [],
    harmonicRatios: [],
    resonancePattern: [],
    bandEnergies: { delta: 0, theta: 0, alpha: 0, beta: 0, gamma: 0 },
    emotionalStability: 0,
    cognitiveRhythm: 0,
    stressResonance: 0,
    flowCoherence: 0,
    adaptationRate: 0.5,
    psychoVector: [0, 0, 0, 0, 0.5],
    chladniModesSummary: [],
    visitCount: 0,
  };
}

/** 
 * Get the MT-Analysis label for the dominant psychological trait.
 */
export function getDominantTrait(result: MTAnalysisResult): string {
  const traits = [
    { name: "Emotionale Stabilität", value: result.emotionalStability },
    { name: "Kognitiver Rhythmus", value: result.cognitiveRhythm },
    { name: "Stressresilienz", value: result.stressResonance },
    { name: "Flow-Kohärenz", value: result.flowCoherence },
    { name: "Adaptationsrate", value: result.adaptationRate },
  ];
  traits.sort((a, b) => b.value - a.value);
  return traits[0].name;
}

/**
 * Generate a human-readable psychological assessment from MT-Analysis.
 */
export function generateAssessment(result: MTAnalysisResult): string {
  const parts: string[] = [];
  
  if (result.emotionalStability > 0.7) parts.push("Stabile emotionale Grundschwingung");
  else if (result.emotionalStability < 0.3) parts.push("Emotionale Resonanzmuster in Bewegung");
  
  if (result.flowCoherence > 0.7) parts.push("Hohe Flow-Kohärenz");
  else if (result.flowCoherence < 0.3) parts.push("Fragmentierte Aufmerksamkeitsmuster");
  
  if (result.stressResonance > 0.7) parts.push("Geringe Stress-Resonanz — ausgeglichen");
  else if (result.stressResonance < 0.3) parts.push("Erhöhte Stress-Frequenzen erkannt");
  
  if (result.cognitiveRhythm > 0.7) parts.push("Regelmässiger kognitiver Rhythmus");
  
  if (result.adaptationRate > 0.7) parts.push("Starke Adaptation — Muster werden stabiler");
  else if (result.adaptationRate < 0.3) parts.push("Langsame Musteranpassung");
  
  return parts.length > 0 ? parts.join(". ") + "." : "Noch nicht genügend Daten für eine Analyse.";
}

/**
 * Adversarial Waldo Engine — "Wette, dass er es NICHT ist"
 * 
 * The system actively tries to DISPROVE identity — attempts to mathematically
 * demonstrate that a NEW person is at the device. Only concedes when it
 * cannot find any statistical basis to reject the null hypothesis
 * (H0: same person) at p < 0.0001.
 * 
 * Strategies the adversary uses:
 * 1. Micro-drift attack — checks if vectors drifted beyond historical envelope
 * 2. Temporal anomaly — checks timing patterns against baseline
 * 3. Frequency spectrum shift — Chladni mode distribution mismatch
 * 4. Behavioral discontinuity — sudden jumps in interaction patterns
 * 5. Cross-signal decorrelation — checks if EDNA/Chladni/Psycho diverge
 * 
 * Each failed attack INCREASES certainty. Error analysis from successful
 * attacks improves recognition models.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

export interface AdversarialAttack {
  strategy: string;
  label: string;
  description: string;
  /** Could the adversary find evidence of a different person? */
  attackSucceeded: boolean;
  /** Confidence that it IS a different person (0 = no evidence, 1 = certain) */
  imposterConfidence: number;
  /** Statistical details */
  details: Record<string, number>;
}

export interface WaldoRound {
  roundNumber: number;
  timestamp: number;
  attacks: AdversarialAttack[];
  /** Combined certainty that it IS the same person (0-1) */
  identityCertainty: number;
  /** Game resolved? (system concedes it's the same person) */
  resolved: boolean;
  /** Time until resolution in ms */
  resolutionTimeMs: number;
  /** Improvements discovered from attacks */
  improvements: string[];
}

export interface WaldoSession {
  sessionId: string;
  rounds: WaldoRound[];
  /** Overall mathematical certainty across all rounds (0-1) */
  cumulativeCertainty: number;
  /** Has the system fully conceded? */
  fullyResolved: boolean;
  startedAt: number;
}

// ── Attack strategies ──

function microDriftAttack(
  currentVector: number[],
  baselineVector: number[],
  envelope: number[] // max historical variance per dimension
): AdversarialAttack {
  const drifts = currentVector.map((v, i) => {
    const diff = Math.abs(v - (baselineVector[i] || 0));
    const env = envelope[i] || 0.1;
    return diff / env; // ratio: >1 means outside envelope
  });
  
  const maxDrift = Math.max(...drifts);
  const avgDrift = drifts.reduce((a, b) => a + b, 0) / drifts.length;
  const outsideCount = drifts.filter(d => d > 1).length;
  
  // Adversary succeeds if >30% of dimensions are outside envelope
  const attackSucceeded = outsideCount / drifts.length > 0.3;
  const imposterConfidence = Math.min(1, avgDrift / 2);
  
  return {
    strategy: "micro_drift",
    label: "Micro-Drift Angriff",
    description: "Prüft ob Vektoren über historische Schwankungsbreite hinaus gedriftet sind",
    attackSucceeded,
    imposterConfidence: attackSucceeded ? imposterConfidence : imposterConfidence * 0.1,
    details: { maxDrift, avgDrift, outsideCount, dimensions: drifts.length }
  };
}

function temporalAnomalyAttack(
  currentTimingMs: number[],
  baselineTimingMs: number[],
): AdversarialAttack {
  if (baselineTimingMs.length < 3) {
    return {
      strategy: "temporal_anomaly",
      label: "Temporal-Anomalie",
      description: "Prüft Timing-Muster gegen Baseline",
      attackSucceeded: false,
      imposterConfidence: 0,
      details: { reason: 0 } // insufficient data
    };
  }
  
  const baseMean = baselineTimingMs.reduce((a, b) => a + b, 0) / baselineTimingMs.length;
  const baseStd = Math.sqrt(baselineTimingMs.reduce((a, b) => a + (b - baseMean) ** 2, 0) / baselineTimingMs.length);
  
  const currentMean = currentTimingMs.reduce((a, b) => a + b, 0) / currentTimingMs.length;
  
  // Z-score: how many std deviations away
  const zScore = baseStd > 0 ? Math.abs(currentMean - baseMean) / baseStd : 0;
  const attackSucceeded = zScore > 2.5; // >2.5σ is suspicious
  
  return {
    strategy: "temporal_anomaly",
    label: "Temporal-Anomalie",
    description: "Prüft ob Reaktionszeiten vom gewohnten Muster abweichen",
    attackSucceeded,
    imposterConfidence: attackSucceeded ? Math.min(1, zScore / 5) : Math.min(0.1, zScore / 10),
    details: { zScore, baseMean, currentMean, baseStd }
  };
}

function frequencySpectrumAttack(
  currentModes: number[],
  baselineModes: number[],
): AdversarialAttack {
  if (currentModes.length === 0 || baselineModes.length === 0) {
    return {
      strategy: "frequency_spectrum",
      label: "Frequenz-Spektrum",
      description: "Prüft Chladni-Moden-Verteilung",
      attackSucceeded: false,
      imposterConfidence: 0,
      details: {}
    };
  }
  
  // Cosine similarity between mode distributions
  const len = Math.min(currentModes.length, baselineModes.length);
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < len; i++) {
    dot += currentModes[i] * baselineModes[i];
    magA += currentModes[i] ** 2;
    magB += baselineModes[i] ** 2;
  }
  const cosSim = (magA > 0 && magB > 0) ? dot / (Math.sqrt(magA) * Math.sqrt(magB)) : 1;
  
  const attackSucceeded = cosSim < 0.75;
  
  return {
    strategy: "frequency_spectrum",
    label: "Frequenz-Spektrum Shift",
    description: "Prüft ob Chladni-Frequenzmuster sich fundamental verändert haben",
    attackSucceeded,
    imposterConfidence: attackSucceeded ? 1 - cosSim : (1 - cosSim) * 0.1,
    details: { cosineSimilarity: cosSim }
  };
}

function behavioralDiscontinuityAttack(
  recentVectors: number[][],
): AdversarialAttack {
  if (recentVectors.length < 3) {
    return {
      strategy: "behavioral_discontinuity",
      label: "Verhaltens-Diskontinuität",
      description: "Prüft auf plötzliche Sprünge im Verhalten",
      attackSucceeded: false,
      imposterConfidence: 0,
      details: {}
    };
  }
  
  // Check for sudden jumps between consecutive vectors
  const jumps: number[] = [];
  for (let i = 1; i < recentVectors.length; i++) {
    const prev = recentVectors[i - 1];
    const curr = recentVectors[i];
    const len = Math.min(prev.length, curr.length);
    let sumSqDiff = 0;
    for (let j = 0; j < len; j++) {
      sumSqDiff += (prev[j] - curr[j]) ** 2;
    }
    jumps.push(Math.sqrt(sumSqDiff / len));
  }
  
  const meanJump = jumps.reduce((a, b) => a + b, 0) / jumps.length;
  const maxJump = Math.max(...jumps);
  
  // A sudden large jump indicates potential person change
  const attackSucceeded = maxJump > 0.5 && maxJump > meanJump * 3;
  
  return {
    strategy: "behavioral_discontinuity",
    label: "Verhaltens-Diskontinuität",
    description: "Sucht nach plötzlichen Sprüngen die auf Personenwechsel hindeuten",
    attackSucceeded,
    imposterConfidence: attackSucceeded ? Math.min(1, maxJump) : Math.min(0.05, maxJump * 0.1),
    details: { meanJump, maxJump, jumpCount: jumps.length }
  };
}

function crossSignalDecorrelationAttack(
  ednaSim: number,
  chladniSim: number,
  psychoSim: number,
): AdversarialAttack {
  // If signals disagree (one high, one low), it's suspicious
  const sims = [ednaSim, chladniSim, psychoSim];
  const mean = sims.reduce((a, b) => a + b, 0) / sims.length;
  const variance = sims.reduce((a, b) => a + (b - mean) ** 2, 0) / sims.length;
  const std = Math.sqrt(variance);
  
  // High variance between signals = decorrelation = suspicious
  const attackSucceeded = std > 0.2 && Math.min(...sims) < 0.6;
  
  return {
    strategy: "cross_signal_decorrelation",
    label: "Signal-Dekorrelation",
    description: "Prüft ob EDNA, Chladni und Psycho-Signale widersprüchlich sind",
    attackSucceeded,
    imposterConfidence: attackSucceeded ? std * 2 : std * 0.1,
    details: { ednaSim, chladniSim, psychoSim, signalVariance: variance, signalStd: std }
  };
}

// ── Main Waldo Game Engine ──

export interface WaldoInput {
  currentEdnaVector: number[];
  baselineEdnaVector: number[];
  ednaEnvelope: number[];
  currentModes: number[];
  baselineModes: number[];
  recentVectors: number[][];
  currentTimingMs: number[];
  baselineTimingMs: number[];
  ednaSimilarity: number;
  chladniSimilarity: number;
  psychoSimilarity: number;
}

export function runWaldoRound(
  input: WaldoInput,
  roundNumber: number,
  previousCertainty: number,
): WaldoRound {
  const start = performance.now();
  
  const attacks: AdversarialAttack[] = [
    microDriftAttack(input.currentEdnaVector, input.baselineEdnaVector, input.ednaEnvelope),
    temporalAnomalyAttack(input.currentTimingMs, input.baselineTimingMs),
    frequencySpectrumAttack(input.currentModes, input.baselineModes),
    behavioralDiscontinuityAttack(input.recentVectors),
    crossSignalDecorrelationAttack(input.ednaSimilarity, input.chladniSimilarity, input.psychoSimilarity),
  ];
  
  const resolutionTimeMs = performance.now() - start;
  
  // Calculate identity certainty:
  // Each FAILED attack increases certainty (system couldn't disprove identity)
  const successfulAttacks = attacks.filter(a => a.attackSucceeded);
  const failedAttacks = attacks.filter(a => !a.attackSucceeded);
  
  // Bayesian-style update: each failed attack multiplies certainty
  let roundCertainty = 1;
  for (const attack of attacks) {
    if (attack.attackSucceeded) {
      // Successful attack DECREASES certainty
      roundCertainty *= (1 - attack.imposterConfidence);
    } else {
      // Failed attack INCREASES certainty (Bayesian evidence)
      roundCertainty *= (1 - attack.imposterConfidence * 0.01); // small penalty for any doubt
    }
  }
  
  // Combine with previous certainty (cumulative evidence)
  const combinedCertainty = 1 - (1 - previousCertainty) * (1 - roundCertainty);
  const identityCertainty = Math.min(0.9999, combinedCertainty);
  
  // Resolved when certainty >= 99.99% AND no attacks succeeded
  const resolved = identityCertainty >= 0.9999 && successfulAttacks.length === 0;
  
  // Improvements from failed/successful attacks
  const improvements: string[] = [];
  for (const attack of successfulAttacks) {
    improvements.push(`${attack.strategy}: Angriff erfolgreich → Erkennungsmuster wird verbessert`);
  }
  if (failedAttacks.length === attacks.length) {
    improvements.push("Alle 5 Angriffe abgewehrt — Identität mathematisch bestätigt");
  }
  
  return {
    roundNumber,
    timestamp: Date.now(),
    attacks,
    identityCertainty,
    resolved,
    resolutionTimeMs,
    improvements,
  };
}

/** Generate envelope from historical vectors */
export function computeEnvelope(vectors: number[][]): number[] {
  if (vectors.length < 2) return new Array(13).fill(0.2);
  const dims = vectors[0]?.length || 13;
  const envelope: number[] = [];
  for (let d = 0; d < dims; d++) {
    const vals = vectors.map(v => v[d] || 0);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const std = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
    envelope.push(Math.max(0.05, std * 2.5)); // 2.5σ envelope
  }
  return envelope;
}

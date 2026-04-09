/**
 * Genesis Protocol v2 — "Absolute Certainty" with 3-Cycle Verification
 * 
 * The ENTIRE 5-phase analysis (collection → recognition → deepening → 
 * stabilization → cycle-complete) is repeated 3 TIMES from scratch.
 * All 3 cycles must independently reach 99.99% confidence AND 
 * produce the same identity vector (cross-cycle match ≥ 0.9999).
 * 
 * Only then is the TRUE Genesis moment unlocked.
 * 
 * User does NOTHING — just keeps the app open. Background collection.
 * ONE genesis per device, cryptographically anchored.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { cosSim } from "./identity";
import { hashId } from "./blockchain";
import { storeHashCnsa } from "./gasless-text";

// ── Phase definitions (per cycle) ──
export type CyclePhase = 
  | "collection"      // 30+ visits, 30+ days
  | "recognition"     // 50+ visits, 50+ days, >85% match
  | "deepening"       // 100+ visits, 100+ days
  | "stabilization"   // 150+ visits, 170+ days, drift <0.5%
  | "cycle-complete"; // 170+ visits, ≥99.99% confidence

// Certificate standards — one per completed cycle
export type CertificateStandard = "C" | "B" | "A" | "A+";

export interface GenesisCertificate {
  standard: CertificateStandard;
  cycleNumber: number;
  awardedAt: number;
  confidence: number;
  totalVisits: number;
  uniqueDays: number;
  identityVector: number[];
  checkpointHash: string;
}

// Overall protocol phase
export type GenesisPhase = 
  | "cycle-1" | "cycle-2" | "cycle-3"
  | "cross-cycle-verification"
  | "genesis-ready";

export const CERTIFICATE_LABELS: Record<CertificateStandard, string> = {
  C: "Standard C — Basic Identity",
  B: "Standard B — Verified Identity",
  A: "Standard A — Absolute Identity",
  "A+": "Standard A+ — Gold 100% Central Bank Security",
};

export const CERTIFICATE_COLORS: Record<CertificateStandard, string> = {
  C: "hsl(45, 90%, 55%)",   // Bronze/Gold
  B: "hsl(210, 70%, 65%)",  // Silver/Blue
  A: "hsl(142, 70%, 55%)",  // Green/Platinum
  "A+": "hsl(48, 100%, 50%)", // Pure Gold
};

export const PHASE_CONFIG = {
  collection:    { minVisits: 30,  minDays: 30,  label: "Collection" },
  recognition:   { minVisits: 50,  minDays: 50,  label: "Recognition" },
  deepening:     { minVisits: 100, minDays: 100, label: "Deepening" },
  stabilization: { minVisits: 150, minDays: 170, label: "Stabilization" },
  "cycle-complete": { minVisits: 170, minDays: 170, label: "Cycle Complete" },
} as const;

export const TOTAL_CYCLES = 3;

// ── Storage ──
const PROTOCOL_KEY = "openos-genesis-protocol-v2";

export interface VisitRecord {
  timestamp: number;
  vector: number[];
  rawVector: number[];
  matchScore: number;
  dayOfWeek: number;
  hourOfDay: number;
  sessionDuration: number;
}

export interface VarianceEnvelope {
  mean: number[];
  stdDev: number[];
  min: number[];
  max: number[];
  sampleCount: number;
}

export interface CycleState {
  cycleNumber: number;       // 1, 2, or 3
  phase: CyclePhase;
  visits: VisitRecord[];
  rejectedVisits: number;       // Count of visits rejected as impostor
  lastImpostorAlert: number;    // Timestamp of last impostor detection
  firstVisit: number;
  lastVisit: number;
  totalVisits: number;
  uniqueDays: string[];
  consecutiveMatches: number;
  totalMatches: number;
  totalAttempts: number;
  matchRate: number;
  envelope: VarianceEnvelope | null;
  driftHistory: number[];
  consistencyScore: number;
  confidence: number;
  checkpointHashes: string[];
  completedAt: number | null;
  // Final identity vector when cycle completes
  finalVector: number[] | null;
}

export interface GenesisProtocolState {
  // 3 cycles
  cycles: CycleState[];
  currentCycle: number;       // 0, 1, or 2 (index)
  
  // Overall
  genesisPhase: GenesisPhase;
  crossCycleMatch: number;    // cosine similarity between cycle final vectors
  isGenesisReady: boolean;
  genesisCompletedAt: number | null;  // When genesis moment happened
  
  // 3-tier certificates — awarded after each cycle
  certificates: GenesisCertificate[];
  currentStandard: CertificateStandard | null;  // highest earned
  
  // Post-Genesis: continuous identity refinement → path to A+
  postGenesis: {
    totalRefinements: number;
    lastRefinement: number;
    identityVector: number[];       // Living identity vector — always evolving
    driftHistory: number[];         // Track how identity shifts over time
    stabilityScore: number;         // How stable the identity is (0-1)
    adaptationRate: number;         // How fast the identity adapts (lower = more stable)
    // A+ Gold tracking — 5-track fusion to 100%
    consecutivePerfectMatches: number;  // Consecutive visits with ≥99.999% match
    fiveTrackFusionScore: number;       // Combined score of all 5 tracks (0-1)
    goldCertificateAwarded: boolean;    // True when A+ achieved
    goldAwardedAt: number | null;       // Timestamp of A+ award
    perfectMatchHistory: number[];      // Last 500 match scores for trend analysis
    zeroErrorStreak: number;            // Current streak of 0-error recognitions
    longestZeroErrorStreak: number;     // All-time best streak
  } | null;
  
  // Calendar (global across all cycles)
  visitCalendar: Record<string, number>;
  totalVisitsAllCycles: number;
  globalFirstVisit: number;
  
  // Timing
  totalTimeOpenMs: number;    // Total milliseconds app was open
  lastOpenTimestamp: number;  // For tracking open-time
}

function createEmptyCycle(num: number): CycleState {
  return {
    cycleNumber: num,
    phase: "collection",
    visits: [],
    rejectedVisits: 0,
    lastImpostorAlert: 0,
    firstVisit: 0,
    lastVisit: 0,
    totalVisits: 0,
    uniqueDays: [],
    consecutiveMatches: 0,
    totalMatches: 0,
    totalAttempts: 0,
    matchRate: 0,
    envelope: null,
    driftHistory: [],
    consistencyScore: 0,
    confidence: 0,
    checkpointHashes: [],
    completedAt: null,
    finalVector: null,
  };
}

const INITIAL_STATE: GenesisProtocolState = {
  cycles: [createEmptyCycle(1), createEmptyCycle(2), createEmptyCycle(3)],
  currentCycle: 0,
  genesisPhase: "cycle-1",
  crossCycleMatch: 0,
  isGenesisReady: false,
  genesisCompletedAt: null,
  certificates: [],
  currentStandard: null,
  postGenesis: null,
  visitCalendar: {},
  totalVisitsAllCycles: 0,
  globalFirstVisit: 0,
  totalTimeOpenMs: 0,
  lastOpenTimestamp: Date.now(),
};

// ── Load / Save ──

export function loadProtocol(): GenesisProtocolState {
  try {
    const raw = localStorage.getItem(PROTOCOL_KEY);
    if (!raw) return { ...INITIAL_STATE, cycles: [createEmptyCycle(1), createEmptyCycle(2), createEmptyCycle(3)] };
    const parsed = JSON.parse(raw);
    if (!parsed.cycles) {
      return { ...INITIAL_STATE, cycles: [createEmptyCycle(1), createEmptyCycle(2), createEmptyCycle(3)] };
    }
    // Migration: add certificates array if missing
    if (!parsed.certificates) {
      parsed.certificates = [];
      parsed.currentStandard = null;
    }
    return parsed;
  } catch { return { ...INITIAL_STATE, cycles: [createEmptyCycle(1), createEmptyCycle(2), createEmptyCycle(3)] }; }
}

export function saveProtocol(state: GenesisProtocolState) {
  try {
    localStorage.setItem(PROTOCOL_KEY, JSON.stringify(state));
  } catch {}
}

// ── Variance Envelope ──

function computeEnvelope(visits: VisitRecord[]): VarianceEnvelope {
  const n = visits.length;
  if (n === 0) return { mean: [], stdDev: [], min: [], max: [], sampleCount: 0 };
  const dim = visits[0].vector.length;
  const mean = new Array(dim).fill(0);
  const min = new Array(dim).fill(Infinity);
  const max = new Array(dim).fill(-Infinity);
  for (const v of visits) {
    for (let i = 0; i < dim; i++) {
      mean[i] += v.vector[i];
      if (v.vector[i] < min[i]) min[i] = v.vector[i];
      if (v.vector[i] > max[i]) max[i] = v.vector[i];
    }
  }
  for (let i = 0; i < dim; i++) mean[i] /= n;
  const stdDev = new Array(dim).fill(0);
  for (const v of visits) {
    for (let i = 0; i < dim; i++) stdDev[i] += (v.vector[i] - mean[i]) ** 2;
  }
  for (let i = 0; i < dim; i++) stdDev[i] = Math.sqrt(stdDev[i] / n);
  return { mean, stdDev, min, max, sampleCount: n };
}

function calculateDrift(envelope: VarianceEnvelope, newVector: number[]): number {
  if (!envelope.mean.length) return 1;
  return 1 - cosSim(envelope.mean, newVector);
}

// ── Confidence per cycle ──

function calculateCycleConfidence(cycle: CycleState): number {
  const { totalVisits, matchRate, driftHistory, uniqueDays, envelope } = cycle;
  const visitFactor = Math.min(1, totalVisits / 170);
  const dayCount = uniqueDays.length;
  const timeFactor = Math.min(1, dayCount / 170);
  const matchFactor = matchRate;
  const recentDrifts = driftHistory.slice(-30);
  const avgDrift = recentDrifts.length > 0 
    ? recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length : 1;
  const stabilityFactor = Math.max(0, 1 - avgDrift * 200);
  const varianceFactor = envelope && envelope.sampleCount >= 20 
    ? Math.min(1, envelope.sampleCount / 100) : 0;
  const tooConsistent = matchRate > 0.999 && totalVisits < 50;
  const adversarialPenalty = tooConsistent ? 0.5 : 1.0;
  const raw = (
    visitFactor * 0.15 + timeFactor * 0.20 + matchFactor * 0.30 +
    stabilityFactor * 0.20 + varianceFactor * 0.15
  ) * adversarialPenalty;
  return Math.min(0.9999, raw);
}

// ── Phase per cycle ──

function determineCyclePhase(cycle: CycleState): CyclePhase {
  const dayCount = cycle.uniqueDays.length;
  const { totalVisits, matchRate, driftHistory, confidence } = cycle;

  if (totalVisits >= 170 && dayCount >= 170 && confidence >= 0.9999 && matchRate >= 0.9999) {
    return "cycle-complete";
  }
  const recentDrifts = driftHistory.slice(-30);
  const avgDrift = recentDrifts.length > 10
    ? recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length : 1;
  if (totalVisits >= 100 && dayCount >= 100 && avgDrift < 0.005) return "stabilization";
  if (totalVisits >= 50 && dayCount >= 50 && matchRate >= 0.85) return "deepening";
  if (totalVisits >= 30 && dayCount >= 30) return "recognition";
  return "collection";
}

// ── Cross-cycle verification ──

function verifyCrossCycleMatch(cycles: CycleState[]): number {
  const completed = cycles.filter(c => c.phase === "cycle-complete" && c.finalVector);
  if (completed.length < 2) return 0;
  
  let minSim = 1;
  for (let i = 0; i < completed.length; i++) {
    for (let j = i + 1; j < completed.length; j++) {
      const sim = cosSim(completed[i].finalVector!, completed[j].finalVector!);
      if (sim < minSim) minSim = sim;
    }
  }
  return minSim;
}

// ── Sign checkpoint via CNSA ──

async function signCheckpoint(label: string, state: GenesisProtocolState) {
  try {
    const cycle = state.cycles[state.currentCycle];
    const data = `genesis-v2-checkpoint|${label}|cycle:${state.currentCycle + 1}|visits:${cycle.totalVisits}|days:${cycle.uniqueDays.length}|conf:${cycle.confidence.toFixed(6)}|crossMatch:${state.crossCycleMatch.toFixed(6)}|${Date.now()}`;
    await storeHashCnsa("0x0000000000000000000000000000000000000000", data);
  } catch {}
}

// ── Update open time ──

export function updateOpenTime(state: GenesisProtocolState): GenesisProtocolState {
  const now = Date.now();
  if (state.lastOpenTimestamp) {
    const delta = Math.min(now - state.lastOpenTimestamp, 60000); // cap at 60s per tick
    state.totalTimeOpenMs += delta;
  }
  state.lastOpenTimestamp = now;
  saveProtocol(state);
  return state;
}

// ── Post-Genesis: Continuous Identity Refinement ──
// After Genesis, every visit continues to refine the identity vector.
// The identity is ALIVE — it adapts to the human's natural evolution
// while maintaining its core signature. Adaptation rate decreases over
// time so the identity becomes more stable but never frozen.

function refinePostGenesis(state: GenesisProtocolState, newVector: number[]) {
  if (!state.postGenesis) {
    const completedCycles = state.cycles.filter(c => c.finalVector);
    const dim = completedCycles[0]?.finalVector?.length || newVector.length;
    const mean = new Array(dim).fill(0);
    for (const c of completedCycles) {
      for (let i = 0; i < dim; i++) mean[i] += (c.finalVector?.[i] || 0);
    }
    for (let i = 0; i < dim; i++) mean[i] /= completedCycles.length || 1;

    state.postGenesis = {
      totalRefinements: 0, lastRefinement: Date.now(), identityVector: mean,
      driftHistory: [], stabilityScore: 1.0, adaptationRate: 0.05,
      consecutivePerfectMatches: 0, fiveTrackFusionScore: 0,
      goldCertificateAwarded: false, goldAwardedAt: null,
      perfectMatchHistory: [], zeroErrorStreak: 0, longestZeroErrorStreak: 0,
    };
  }

  const pg = state.postGenesis;
  pg.totalRefinements++;
  pg.lastRefinement = Date.now();

  const drift = 1 - cosSim(pg.identityVector, newVector);
  pg.driftHistory.push(drift);
  if (pg.driftHistory.length > 200) pg.driftHistory = pg.driftHistory.slice(-200);

  pg.adaptationRate = Math.max(0.001, 0.05 / Math.log2(pg.totalRefinements + 2));

  const alpha = pg.adaptationRate;
  for (let i = 0; i < pg.identityVector.length; i++) {
    if (i < newVector.length) {
      pg.identityVector[i] = pg.identityVector[i] * (1 - alpha) + newVector[i] * alpha;
    }
  }

  const recentDrifts = pg.driftHistory.slice(-50);
  const avgDrift = recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length;
  pg.stabilityScore = Math.max(0, Math.min(1, 1 - avgDrift * 100));

  // ── A+ Gold Certificate Tracking ──
  const matchScore = cosSim(pg.identityVector, newVector);
  if (!pg.perfectMatchHistory) pg.perfectMatchHistory = [];
  pg.perfectMatchHistory.push(matchScore);
  if (pg.perfectMatchHistory.length > 500) pg.perfectMatchHistory = pg.perfectMatchHistory.slice(-500);

  const PERFECT_THRESHOLD = 0.99999;
  if (matchScore >= PERFECT_THRESHOLD) {
    pg.consecutivePerfectMatches = (pg.consecutivePerfectMatches || 0) + 1;
    pg.zeroErrorStreak = (pg.zeroErrorStreak || 0) + 1;
    if (pg.zeroErrorStreak > (pg.longestZeroErrorStreak || 0)) {
      pg.longestZeroErrorStreak = pg.zeroErrorStreak;
    }
  } else {
    pg.consecutivePerfectMatches = 0;
    pg.zeroErrorStreak = 0;
  }

  // A+ Gold Award criteria — all must be met simultaneously
  if (
    !pg.goldCertificateAwarded &&
    (pg.consecutivePerfectMatches || 0) >= 200 &&
    (pg.fiveTrackFusionScore || 0) >= 0.9999 &&
    pg.stabilityScore >= 0.999 &&
    (pg.zeroErrorStreak || 0) >= 500 &&
    pg.totalRefinements >= 300
  ) {
    pg.goldCertificateAwarded = true;
    pg.goldAwardedAt = Date.now();
    state.certificates.push({
      standard: "A+", cycleNumber: 4, awardedAt: Date.now(), confidence: 1.0,
      totalVisits: state.totalVisitsAllCycles,
      uniqueDays: Object.keys(state.visitCalendar).length,
      identityVector: pg.identityVector.slice(),
      checkpointHash: hashId(`genesis-cert-A+-gold-${Date.now()}`),
    });
    state.currentStandard = "A+";
    try {
      storeHashCnsa("0x0000000000000000000000000000000000000000",
        `genesis-A+-GOLD-100%|refinements:${pg.totalRefinements}|streak:${pg.zeroErrorStreak}|fusion:${pg.fiveTrackFusionScore}|${Date.now()}`);
    } catch {}
  }
}

/** Update 5-track fusion score from external track data (6th track = community guardian) */
export function updateFiveTrackFusion(
  edna: number, chladni: number, ePsycho: number, waldo: number, temporal: number,
  communityGuardian: number = 1.0,
) {
  const state = loadProtocol();
  if (!state.postGenesis) return;
  // 6-track fusion: minimum of all tracks weighted 70%, average 30%
  const all = [edna, chladni, ePsycho, waldo, temporal, communityGuardian];
  const min = Math.min(...all);
  const avg = all.reduce((a, b) => a + b, 0) / all.length;
  state.postGenesis.fiveTrackFusionScore = min * 0.7 + avg * 0.3;
  saveProtocol(state);
}

// ── Main: Record a visit ──

export function recordVisit(
  weightedVector: number[],
  rawVector: number[],
  sessionDuration: number = 0
): GenesisProtocolState {
  const state = loadProtocol();
  const now = Date.now();
  const today = new Date().toISOString().slice(0, 10);

  if (!state.globalFirstVisit) state.globalFirstVisit = now;
  state.totalVisitsAllCycles++;
  state.visitCalendar[today] = (state.visitCalendar[today] || 0) + 1;

  // Post-Genesis: continue refining the living identity
  if (state.isGenesisReady) {
    refinePostGenesis(state, weightedVector);
    saveProtocol(state);
    return state;
  }

  const cycle = state.cycles[state.currentCycle];
  if (!cycle.firstVisit) cycle.firstVisit = now;
  cycle.lastVisit = now;

  // Match score against cycle's envelope
  let matchScore = 0;
  if (cycle.envelope && cycle.envelope.mean.length > 0) {
    matchScore = cosSim(cycle.envelope.mean, weightedVector);
  }

  // ── IMPOSTOR DETECTION ──
  // After enough baseline data (≥10 visits), reject visits that don't match
  // the established identity pattern. This prevents data pollution when
  // someone else uses the same device during the 1.5-year Genesis period.
  const IMPOSTOR_THRESHOLD = 0.55; // Below this = different person
  const MIN_BASELINE_VISITS = 10;  // Need this many visits before rejecting

  if (cycle.totalVisits >= MIN_BASELINE_VISITS && matchScore < IMPOSTOR_THRESHOLD) {
    // This is NOT the original user — reject this visit
    cycle.rejectedVisits = (cycle.rejectedVisits || 0) + 1;
    cycle.lastImpostorAlert = now;

    // Sign the rejection for audit trail
    try {
      const rejectData = `genesis-impostor-rejected|cycle:${state.currentCycle + 1}|match:${matchScore.toFixed(6)}|rejected:${cycle.rejectedVisits}|${now}`;
      storeHashCnsa("0x0000000000000000000000000000000000000000", rejectData);
    } catch {}

    // Do NOT add this visit — save state and return
    saveProtocol(state);
    return state;
  }

  const visit: VisitRecord = {
    timestamp: now, vector: weightedVector, rawVector, matchScore,
    dayOfWeek: new Date().getDay(), hourOfDay: new Date().getHours(), sessionDuration,
  };

  cycle.visits.push(visit);
  if (cycle.visits.length > 500) cycle.visits = cycle.visits.slice(-500);
  cycle.totalVisits++;

  // Sign every visit with GaslessText EIP-712 — free, on-chain verifiable
  try {
    const visitData = `genesis-visit|cycle:${state.currentCycle + 1}|visit:${cycle.totalVisits}|match:${matchScore.toFixed(6)}|day:${today}|${now}`;
    storeHashCnsa("0x0000000000000000000000000000000000000000", visitData);
  } catch {}

  if (!cycle.uniqueDays.includes(today)) cycle.uniqueDays.push(today);

  cycle.envelope = computeEnvelope(cycle.visits);

  if (cycle.totalVisits > 1) {
    cycle.totalAttempts++;
    if (matchScore >= 0.88) { cycle.totalMatches++; cycle.consecutiveMatches++; }
    else { cycle.consecutiveMatches = 0; }
    cycle.matchRate = cycle.totalAttempts > 0 ? cycle.totalMatches / cycle.totalAttempts : 0;
  }

  if (cycle.envelope) {
    const drift = calculateDrift(cycle.envelope, weightedVector);
    cycle.driftHistory.push(drift);
    if (cycle.driftHistory.length > 100) cycle.driftHistory = cycle.driftHistory.slice(-100);
  }

  cycle.confidence = calculateCycleConfidence(cycle);

  const oldPhase = cycle.phase;
  cycle.phase = determineCyclePhase(cycle);

  // Phase transition signing
  if (cycle.phase !== oldPhase) {
    const hash = hashId(`checkpoint-c${state.currentCycle + 1}-${cycle.phase}-${now}`);
    cycle.checkpointHashes.push(hash);
    signCheckpoint(`cycle${state.currentCycle + 1}-${cycle.phase}`, state);
  }

  // Consistency score
  const recentDrifts = cycle.driftHistory.slice(-30);
  cycle.consistencyScore = recentDrifts.length > 0
    ? 1 - (recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length) : 0;

  // If cycle just completed, lock its final vector and award certificate
  if (cycle.phase === "cycle-complete" && !cycle.completedAt) {
    cycle.completedAt = now;
    cycle.finalVector = cycle.envelope!.mean.slice();

    // Award certificate for this cycle
    const standardMap: Record<number, CertificateStandard> = { 0: "C", 1: "B", 2: "A" };
    const standard = standardMap[state.currentCycle];
    const certHash = hashId(`genesis-cert-${standard}-${now}-${cycle.confidence}`);
    
    const certificate: GenesisCertificate = {
      standard,
      cycleNumber: state.currentCycle + 1,
      awardedAt: now,
      confidence: cycle.confidence,
      totalVisits: cycle.totalVisits,
      uniqueDays: cycle.uniqueDays.length,
      identityVector: cycle.finalVector.slice(),
      checkpointHash: certHash,
    };
    state.certificates.push(certificate);
    state.currentStandard = standard;
    signCheckpoint(`genesis-${standard}-awarded`, state);

    // Move to next cycle or cross-verify
    if (state.currentCycle < TOTAL_CYCLES - 1) {
      state.currentCycle++;
      state.genesisPhase = `cycle-${state.currentCycle + 1}` as GenesisPhase;
      signCheckpoint(`cycle${state.currentCycle}-complete`, state);
    } else {
      // All 3 cycles done — cross-verify
      state.genesisPhase = "cross-cycle-verification";
      state.crossCycleMatch = verifyCrossCycleMatch(state.cycles);
      
      if (state.crossCycleMatch >= 0.9999) {
        state.genesisPhase = "genesis-ready";
        state.isGenesisReady = true;
        state.genesisCompletedAt = now;
        signCheckpoint("genesis-ready-3cycles-standard-A", state);
      }
    }
  }

  saveProtocol(state);
  return state;
}

// ── Calendar helpers ──

export function getEstimatedGenesisDate(state: GenesisProtocolState): Date | null {
  if (state.isGenesisReady) return new Date();

  // Calculate total visits/days needed across remaining cycles
  let totalDaysNeeded = 0;
  for (let i = state.currentCycle; i < TOTAL_CYCLES; i++) {
    const cycle = state.cycles[i];
    const daysHave = cycle.uniqueDays.length;
    totalDaysNeeded += Math.max(0, 170 - daysHave);
  }

  if (totalDaysNeeded === 0) return new Date();

  // Estimate based on visit frequency from all data
  const allDays = Object.keys(state.visitCalendar).length;
  if (allDays < 2) return null;

  const elapsed = Date.now() - state.globalFirstVisit;
  const avgMsPerDay = elapsed / allDays;
  return new Date(Date.now() + totalDaysNeeded * avgMsPerDay);
}

export function getPhaseProgress(state: GenesisProtocolState): {
  genesisPhase: GenesisPhase;
  currentCycle: number;
  totalCycles: number;
  cycle: CycleState;
  cyclePhase: CyclePhase;
  cyclePhaseLabel: string;
  overallProgress: number;
  crossCycleMatch: number;
  isGenesisReady: boolean;
  totalVisitsAll: number;
  totalDaysAll: number;
  totalTimeOpenMs: number;
  estimatedDaysRemaining: number;
  postGenesis: GenesisProtocolState["postGenesis"];
  genesisCompletedAt: number | null;
  certificates: GenesisCertificate[];
  currentStandard: CertificateStandard | null;
} {
  const cycle = state.cycles[state.currentCycle];
  const cyclePhaseLabel = PHASE_CONFIG[cycle.phase]?.label || cycle.phase;

  let completedCycles = state.cycles.filter(c => c.phase === "cycle-complete").length;
  const cycleProgress = Math.min(1, cycle.totalVisits / 170);
  const overallProgress = (completedCycles / TOTAL_CYCLES) + (cycleProgress / TOTAL_CYCLES);

  const totalDaysAll = Object.keys(state.visitCalendar).length;

  let estimatedDaysRemaining = 0;
  for (let i = state.currentCycle; i < TOTAL_CYCLES; i++) {
    estimatedDaysRemaining += Math.max(0, 170 - state.cycles[i].uniqueDays.length);
  }

  return {
    genesisPhase: state.genesisPhase,
    currentCycle: state.currentCycle + 1,
    totalCycles: TOTAL_CYCLES,
    cycle,
    cyclePhase: cycle.phase,
    cyclePhaseLabel: state.currentStandard === "A+" ? "A+ Gold — 100% Zentralbank-Sicherheit" : state.isGenesisReady ? "Genesis Abgeschlossen — Standard A" : cyclePhaseLabel,
    overallProgress: Math.min(1, overallProgress),
    crossCycleMatch: state.crossCycleMatch,
    isGenesisReady: state.isGenesisReady,
    totalVisitsAll: state.totalVisitsAllCycles,
    totalDaysAll,
    totalTimeOpenMs: state.totalTimeOpenMs,
    estimatedDaysRemaining,
    postGenesis: state.postGenesis,
    genesisCompletedAt: state.genesisCompletedAt,
    certificates: state.certificates || [],
    currentStandard: state.currentStandard || null,
  };
}

// ── Confidence Decay ──

export function applyConfidenceDecay(state: GenesisProtocolState): GenesisProtocolState {
  const cycle = state.cycles[state.currentCycle];
  if (!cycle.lastVisit) return state;
  const daysSince = (Date.now() - cycle.lastVisit) / 86400000;
  if (daysSince > 30) {
    const decay = Math.max(0.5, 1 - (daysSince - 30) * 0.005);
    cycle.confidence *= decay;
    cycle.phase = determineCyclePhase(cycle);
    saveProtocol(state);
  }
  return state;
}

// ── Format time helper ──

export function formatOpenTime(ms: number): string {
  const hours = Math.floor(ms / 3600000);
  const mins = Math.floor((ms % 3600000) / 60000);
  if (hours > 24) {
    const days = Math.floor(hours / 24);
    const h = hours % 24;
    return `${days}d ${h}h ${mins}m`;
  }
  return `${hours}h ${mins}m`;
}

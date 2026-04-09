/**
 * Genesis Protocol v2 — "Absolute Certainty"
 * 
 * 5 phases over ~6 months of passive behavioral observation.
 * User does NOTHING — just opens the app. System collects in background.
 * Genesis only triggers at 99.99% recognition confidence.
 * 
 * ONE genesis per device, cryptographically anchored.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Klaey
 */

import { IDENTITY_KEYS, SIGNAL_WEIGHTS, CORE_KEYS, cosSim } from "./identity";
import { hashId } from "./blockchain";
import { storeHashCnsa } from "./gasless-text";

// ── Phase definitions ──
export type GenesisPhase = 
  | "collection"      // Day 1–30: Raw data, 30+ visits
  | "recognition"     // Day 30–50: Testing re-recognition, >85% match
  | "deepening"       // Day 50–100: Variance envelope, different states
  | "stabilization"   // Day 100–170: <0.5% drift over 70 days
  | "genesis-ready";  // 170+ visits, ≥99.99% confidence

export interface PhaseRequirements {
  collection: { minVisits: 30; minDays: 30; minSignals: 7 };
  recognition: { minVisits: 50; minDays: 50; minMatchRate: 0.85 };
  deepening: { minVisits: 100; minDays: 100; minVarianceProfiles: 20 };
  stabilization: { minVisits: 150; minDays: 170; maxDrift: 0.005; minConsistency: 0.9999 };
  "genesis-ready": { minVisits: 170; minConfidence: 0.9999 };
}

export const PHASE_CONFIG = {
  collection:    { minVisits: 30,  minDays: 30,  label: "Datensammlung" },
  recognition:   { minVisits: 50,  minDays: 50,  label: "Wiedererkennung" },
  deepening:     { minVisits: 100, minDays: 100, label: "Vertiefung" },
  stabilization: { minVisits: 150, minDays: 170, label: "Stabilisierung" },
  "genesis-ready": { minVisits: 170, minDays: 170, label: "Genesis Bereit" },
} as const;

// ── Storage ──
const PROTOCOL_KEY = "openos-genesis-protocol-v2";

export interface VisitRecord {
  timestamp: number;
  vector: number[];       // Weighted behavioral vector
  rawVector: number[];    // Raw signal values
  matchScore: number;     // How well this matched the running identity
  dayOfWeek: number;
  hourOfDay: number;
  sessionDuration: number;
}

export interface VarianceEnvelope {
  mean: number[];         // Mean vector across all visits
  stdDev: number[];       // Standard deviation per signal
  min: number[];          // Minimum observed per signal
  max: number[];          // Maximum observed per signal
  sampleCount: number;
}

export interface GenesisProtocolState {
  phase: GenesisPhase;
  visits: VisitRecord[];
  firstVisit: number;
  lastVisit: number;
  totalVisits: number;
  uniqueDays: string[];       // ISO date strings
  
  // Recognition tracking
  consecutiveMatches: number;
  totalMatches: number;
  totalAttempts: number;
  matchRate: number;
  
  // Variance envelope
  envelope: VarianceEnvelope | null;
  
  // Stability tracking
  driftHistory: number[];     // Drift % over last N sessions
  consistencyScore: number;   // 0–1
  
  // Confidence
  confidence: number;         // Final confidence 0–1
  
  // Checkpoint chain
  checkpointHashes: string[]; // SHA-512 signed checkpoints per phase
  
  // Calendar data
  visitCalendar: Record<string, number>; // "2026-04-09" → visit count that day
}

const INITIAL_STATE: GenesisProtocolState = {
  phase: "collection",
  visits: [],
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
  visitCalendar: {},
};

// ── Load / Save ──

export function loadProtocol(): GenesisProtocolState {
  try {
    const raw = localStorage.getItem(PROTOCOL_KEY);
    if (!raw) return { ...INITIAL_STATE };
    return JSON.parse(raw);
  } catch { return { ...INITIAL_STATE }; }
}

export function saveProtocol(state: GenesisProtocolState) {
  try {
    localStorage.setItem(PROTOCOL_KEY, JSON.stringify(state));
  } catch { }
}

// ── Variance Envelope calculation ──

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
    for (let i = 0; i < dim; i++) {
      stdDev[i] += (v.vector[i] - mean[i]) ** 2;
    }
  }
  for (let i = 0; i < dim; i++) stdDev[i] = Math.sqrt(stdDev[i] / n);
  
  return { mean, stdDev, min, max, sampleCount: n };
}

// ── Drift calculation ──

function calculateDrift(envelope: VarianceEnvelope, newVector: number[]): number {
  if (!envelope.mean.length) return 1;
  const sim = cosSim(envelope.mean, newVector);
  return 1 - sim; // 0 = no drift, 1 = total drift
}

// ── Confidence calculation ──

function calculateConfidence(state: GenesisProtocolState): number {
  const { totalVisits, matchRate, driftHistory, uniqueDays, envelope } = state;
  
  // Visit factor (0–1): ramp up over 170 visits
  const visitFactor = Math.min(1, totalVisits / 170);
  
  // Time factor (0–1): needs 170+ days
  const dayCount = uniqueDays.length;
  const timeFactor = Math.min(1, dayCount / 170);
  
  // Match rate factor
  const matchFactor = matchRate;
  
  // Stability factor: low drift over recent sessions
  const recentDrifts = driftHistory.slice(-30);
  const avgDrift = recentDrifts.length > 0 
    ? recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length 
    : 1;
  const stabilityFactor = Math.max(0, 1 - avgDrift * 200); // drift < 0.005 → ~1.0
  
  // Variance coverage: how many different "states" were observed
  const varianceFactor = envelope && envelope.sampleCount >= 20 
    ? Math.min(1, envelope.sampleCount / 100)
    : 0;
  
  // Adversarial check: too-perfect consistency is suspicious
  const tooConsistent = matchRate > 0.999 && totalVisits < 50;
  const adversarialPenalty = tooConsistent ? 0.5 : 1.0;
  
  // Weighted confidence
  const raw = (
    visitFactor * 0.15 +
    timeFactor * 0.20 +
    matchFactor * 0.30 +
    stabilityFactor * 0.20 +
    varianceFactor * 0.15
  ) * adversarialPenalty;
  
  return Math.min(0.9999, raw);
}

// ── Phase determination ──

function determinePhase(state: GenesisProtocolState): GenesisPhase {
  const dayCount = state.uniqueDays.length;
  const { totalVisits, matchRate, driftHistory, confidence } = state;
  
  // Genesis-ready check
  if (
    totalVisits >= 170 &&
    dayCount >= 170 &&
    confidence >= 0.9999 &&
    matchRate >= 0.9999
  ) {
    return "genesis-ready";
  }
  
  // Stabilization check
  const recentDrifts = driftHistory.slice(-30);
  const avgDrift = recentDrifts.length > 10
    ? recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length
    : 1;
  if (
    totalVisits >= 100 &&
    dayCount >= 100 &&
    avgDrift < 0.005
  ) {
    return "stabilization";
  }
  
  // Deepening check
  if (
    totalVisits >= 50 &&
    dayCount >= 50 &&
    matchRate >= 0.85
  ) {
    return "deepening";
  }
  
  // Recognition check
  if (
    totalVisits >= 30 &&
    dayCount >= 30
  ) {
    return "recognition";
  }
  
  return "collection";
}

// ── Sign checkpoint via CNSA ──

async function signCheckpoint(phase: GenesisPhase, state: GenesisProtocolState) {
  try {
    const data = `genesis-checkpoint|${phase}|visits:${state.totalVisits}|days:${state.uniqueDays.length}|conf:${state.confidence.toFixed(6)}|match:${state.matchRate.toFixed(6)}|${Date.now()}`;
    await storeHashCnsa("0x0000000000000000000000000000000000000000", data);
  } catch { }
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
  const dayOfWeek = new Date().getDay();
  const hourOfDay = new Date().getHours();
  
  // Initialize first visit
  if (!state.firstVisit) state.firstVisit = now;
  state.lastVisit = now;
  
  // Calculate match score against envelope
  let matchScore = 0;
  if (state.envelope && state.envelope.mean.length > 0) {
    matchScore = cosSim(state.envelope.mean, weightedVector);
  }
  
  // Record visit
  const visit: VisitRecord = {
    timestamp: now,
    vector: weightedVector,
    rawVector,
    matchScore,
    dayOfWeek,
    hourOfDay,
    sessionDuration,
  };
  
  // Keep last 500 visits for envelope (capped for storage)
  state.visits.push(visit);
  if (state.visits.length > 500) state.visits = state.visits.slice(-500);
  
  state.totalVisits++;
  
  // Update calendar
  state.visitCalendar[today] = (state.visitCalendar[today] || 0) + 1;
  
  // Update unique days
  if (!state.uniqueDays.includes(today)) {
    state.uniqueDays.push(today);
  }
  
  // Update envelope
  state.envelope = computeEnvelope(state.visits);
  
  // Update match tracking
  if (state.totalVisits > 1) {
    state.totalAttempts++;
    if (matchScore >= 0.88) {
      state.totalMatches++;
      state.consecutiveMatches++;
    } else {
      state.consecutiveMatches = 0;
    }
    state.matchRate = state.totalAttempts > 0 ? state.totalMatches / state.totalAttempts : 0;
  }
  
  // Update drift
  if (state.envelope) {
    const drift = calculateDrift(state.envelope, weightedVector);
    state.driftHistory.push(drift);
    if (state.driftHistory.length > 100) state.driftHistory = state.driftHistory.slice(-100);
  }
  
  // Calculate confidence
  state.confidence = calculateConfidence(state);
  
  // Determine phase
  const oldPhase = state.phase;
  state.phase = determinePhase(state);
  
  // Sign checkpoint on phase transition
  if (state.phase !== oldPhase) {
    const hash = hashId(`checkpoint-${state.phase}-${now}-${state.totalVisits}`);
    state.checkpointHashes.push(hash);
    signCheckpoint(state.phase, state);
  }
  
  // Update consistency score
  const recentDrifts = state.driftHistory.slice(-30);
  state.consistencyScore = recentDrifts.length > 0
    ? 1 - (recentDrifts.reduce((a, b) => a + b, 0) / recentDrifts.length)
    : 0;
  
  saveProtocol(state);
  return state;
}

// ── Calendar helpers ──

export function getVisitCalendar(state: GenesisProtocolState): Record<string, number> {
  return state.visitCalendar;
}

export function getEstimatedGenesisDate(state: GenesisProtocolState): Date | null {
  if (state.phase === "genesis-ready") return new Date();
  
  const dayCount = state.uniqueDays.length;
  const remaining = Math.max(0, 170 - dayCount);
  
  // Estimate based on visit frequency
  if (dayCount < 2) return null;
  
  const firstDay = new Date(state.firstVisit).getTime();
  const elapsed = Date.now() - firstDay;
  const avgDaysPerVisitDay = elapsed / (dayCount * 86400000);
  
  const estimatedMs = remaining * avgDaysPerVisitDay * 86400000;
  return new Date(Date.now() + estimatedMs);
}

export function getPhaseProgress(state: GenesisProtocolState): {
  phase: GenesisPhase;
  phaseLabel: string;
  phaseIndex: number;
  totalPhases: number;
  overallProgress: number;
  visits: number;
  days: number;
  matchRate: number;
  confidence: number;
  daysRemaining: number;
  visitsRemaining: number;
  isGenesisReady: boolean;
} {
  const phases: GenesisPhase[] = ["collection", "recognition", "deepening", "stabilization", "genesis-ready"];
  const phaseIndex = phases.indexOf(state.phase);
  const dayCount = state.uniqueDays.length;
  
  // Overall progress: weighted by visits and days
  const visitProgress = Math.min(1, state.totalVisits / 170);
  const dayProgress = Math.min(1, dayCount / 170);
  const overallProgress = (visitProgress * 0.4 + dayProgress * 0.4 + state.confidence * 0.2);
  
  return {
    phase: state.phase,
    phaseLabel: PHASE_CONFIG[state.phase].label,
    phaseIndex,
    totalPhases: 5,
    overallProgress,
    visits: state.totalVisits,
    days: dayCount,
    matchRate: state.matchRate,
    confidence: state.confidence,
    daysRemaining: Math.max(0, 170 - dayCount),
    visitsRemaining: Math.max(0, 170 - state.totalVisits),
    isGenesisReady: state.phase === "genesis-ready",
  };
}

// ── Confidence Decay ──
// If user is absent 30+ days, confidence decays slowly

export function applyConfidenceDecay(state: GenesisProtocolState): GenesisProtocolState {
  if (!state.lastVisit) return state;
  
  const daysSinceLastVisit = (Date.now() - state.lastVisit) / 86400000;
  if (daysSinceLastVisit > 30) {
    const decayFactor = Math.max(0.5, 1 - (daysSinceLastVisit - 30) * 0.005);
    state.confidence *= decayFactor;
    state.phase = determinePhase(state);
    saveProtocol(state);
  }
  
  return state;
}

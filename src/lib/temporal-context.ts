/**
 * Temporal Context Analysis — Track 5
 * 
 * Detects behavioral context shifts (work/home/transit/outdoor),
 * time-of-day patterns, mood drift over 1.5 years, and generates
 * 3x/week rapports for the ePsychogram psychiatrist.
 * 
 * Fuses data from all 4 tracks (EDNA, Chladni, ePsychogram, Waldo)
 * to build a comprehensive temporal identity profile.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { autoSign } from "./auto-sign";

const STORAGE_KEY = "openos-temporal-context";

// ─── Context Categories ───────────────────────────────────────
export type BehavioralContext = "home" | "work" | "transit" | "outdoor" | "unknown";

export interface TemporalSnapshot {
  timestamp: number;
  hourOfDay: number;
  dayOfWeek: number;
  context: BehavioralContext;
  moodVector: number[];  // 5D: energy, focus, stress, calmness, engagement
  ednaConfidence: number;
  chladniCoherence: number;
  waldoCertainty: number;
  interactionRate: number;  // events/min
  scrollPattern: number;    // avg scroll speed
  typingCadence: number;    // keystrokes/min normalized
  sessionDuration: number;  // minutes so far
}

export interface DailyProfile {
  date: string;  // YYYY-MM-DD
  snapshots: TemporalSnapshot[];
  dominantContext: BehavioralContext;
  moodCurve: number[][];  // mood vectors through the day
  contextTransitions: number;  // how many context switches
  peakHours: number[];  // most active hours
  avgMoodVector: number[];
}

export interface TemporalState {
  dailyProfiles: DailyProfile[];
  contextPatterns: Record<BehavioralContext, {
    avgHours: number[];
    frequency: number;
    avgMoodVector: number[];
  }>;
  moodBaseline: number[];  // long-term average mood
  moodDriftHistory: Array<{ date: string; drift: number }>;
  weeklyRapports: WeeklyRapport[];
  lastRapportDate: string | null;
  rapportsThisWeek: number;
}

export interface WeeklyRapport {
  id: string;
  generatedAt: number;
  weekStart: string;
  moodTrend: "improving" | "stable" | "declining" | "volatile";
  dominantContexts: BehavioralContext[];
  stressIndicators: string[];
  behavioralShifts: string[];
  recommendations: string[];
  moodDrift: number;
  contextStability: number;
  trackFusionScore: number;  // how well all 4 tracks agree
  summary: string;
}

// ─── Context Detection ────────────────────────────────────────

/**
 * Detect behavioral context from interaction patterns.
 * Uses interaction rate, typing cadence, scroll patterns,
 * and session duration to infer environment.
 */
export function detectContext(
  interactionRate: number,
  typingCadence: number,
  scrollPattern: number,
  sessionDuration: number,
  hourOfDay: number,
): BehavioralContext {
  // Transit: low interaction, short bursts, high scroll
  if (interactionRate < 5 && scrollPattern > 0.7 && sessionDuration < 10) {
    return "transit";
  }
  // Work: high typing, moderate interaction, business hours
  if (typingCadence > 0.6 && hourOfDay >= 8 && hourOfDay <= 18 && interactionRate > 15) {
    return "work";
  }
  // Outdoor: very low interaction, sporadic
  if (interactionRate < 3 && typingCadence < 0.2) {
    return "outdoor";
  }
  // Home: relaxed interaction pattern, evening/weekend
  if ((hourOfDay >= 18 || hourOfDay < 8) && scrollPattern > 0.4) {
    return "home";
  }
  // Default based on time
  if (hourOfDay >= 9 && hourOfDay <= 17) return "work";
  if (hourOfDay >= 18 || hourOfDay < 7) return "home";
  return "unknown";
}

// ─── Mood Vector Computation ──────────────────────────────────

/**
 * Compute 5D mood vector from behavioral signals.
 * [energy, focus, stress, calmness, engagement]
 * All values 0-1.
 */
export function computeMoodVector(
  interactionRate: number,
  typingCadence: number,
  scrollPattern: number,
  ednaConfidence: number,
  waldoCertainty: number,
): number[] {
  const energy = Math.min(1, interactionRate / 30);
  const focus = Math.min(1, typingCadence);
  const stress = Math.max(0, 1 - ednaConfidence) * 0.6 + (1 - waldoCertainty) * 0.4;
  const calmness = Math.min(1, scrollPattern * 0.4 + ednaConfidence * 0.6);
  const engagement = Math.min(1, (interactionRate / 20) * 0.5 + typingCadence * 0.3 + (1 - scrollPattern) * 0.2);
  return [energy, focus, stress, calmness, engagement];
}

// ─── Mood Drift ───────────────────────────────────────────────

function vectorDistance(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.sqrt(sum / a.length);
}

function avgVector(vectors: number[][]): number[] {
  if (!vectors.length) return [0, 0, 0, 0, 0];
  const dim = vectors[0].length;
  const result = new Array(dim).fill(0);
  for (const v of vectors) for (let i = 0; i < dim; i++) result[i] += v[i];
  for (let i = 0; i < dim; i++) result[i] /= vectors.length;
  return result;
}

// ─── State Management ─────────────────────────────────────────

export function loadTemporalState(): TemporalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    dailyProfiles: [],
    contextPatterns: {
      home: { avgHours: [], frequency: 0, avgMoodVector: [0, 0, 0, 0, 0] },
      work: { avgHours: [], frequency: 0, avgMoodVector: [0, 0, 0, 0, 0] },
      transit: { avgHours: [], frequency: 0, avgMoodVector: [0, 0, 0, 0, 0] },
      outdoor: { avgHours: [], frequency: 0, avgMoodVector: [0, 0, 0, 0, 0] },
      unknown: { avgHours: [], frequency: 0, avgMoodVector: [0, 0, 0, 0, 0] },
    },
    moodBaseline: [0.5, 0.5, 0.3, 0.5, 0.5],
    moodDriftHistory: [],
    weeklyRapports: [],
    lastRapportDate: null,
    rapportsThisWeek: 0,
  };
}

function saveTemporalState(state: TemporalState) {
  try {
    // Keep last 550 days (~1.5 years)
    if (state.dailyProfiles.length > 550) {
      state.dailyProfiles = state.dailyProfiles.slice(-550);
    }
    if (state.moodDriftHistory.length > 550) {
      state.moodDriftHistory = state.moodDriftHistory.slice(-550);
    }
    if (state.weeklyRapports.length > 250) {
      state.weeklyRapports = state.weeklyRapports.slice(-250);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

// ─── Record Snapshot ──────────────────────────────────────────

export function recordTemporalSnapshot(
  ednaConfidence: number,
  chladniCoherence: number,
  waldoCertainty: number,
  interactionRate: number,
  scrollPattern: number,
  typingCadence: number,
  sessionDuration: number,
): { snapshot: TemporalSnapshot; context: BehavioralContext; moodVector: number[] } {
  const now = new Date();
  const hourOfDay = now.getHours();
  const dayOfWeek = now.getDay();
  
  const context = detectContext(interactionRate, typingCadence, scrollPattern, sessionDuration, hourOfDay);
  const moodVector = computeMoodVector(interactionRate, typingCadence, scrollPattern, ednaConfidence, waldoCertainty);
  
  const snapshot: TemporalSnapshot = {
    timestamp: Date.now(),
    hourOfDay,
    dayOfWeek,
    context,
    moodVector,
    ednaConfidence,
    chladniCoherence,
    waldoCertainty,
    interactionRate,
    scrollPattern,
    typingCadence,
    sessionDuration,
  };

  const state = loadTemporalState();
  const dateStr = now.toISOString().split("T")[0];
  
  let today = state.dailyProfiles.find(p => p.date === dateStr);
  if (!today) {
    today = {
      date: dateStr,
      snapshots: [],
      dominantContext: "unknown",
      moodCurve: [],
      contextTransitions: 0,
      peakHours: [],
      avgMoodVector: [0, 0, 0, 0, 0],
    };
    state.dailyProfiles.push(today);
  }
  
  today.snapshots.push(snapshot);
  today.moodCurve.push(moodVector);
  today.avgMoodVector = avgVector(today.moodCurve);

  // Auto-sign temporal snapshot (every 5th to avoid spam)
  if (today.snapshots.length % 5 === 0) {
    autoSign("temporal", "temporal-" + dateStr, {
      context, moodVector, hour: hourOfDay, day: dayOfWeek,
      ednaConfidence, waldoCertainty,
    });
  }
  
  // Count context transitions
  if (today.snapshots.length >= 2) {
    const prev = today.snapshots[today.snapshots.length - 2];
    if (prev.context !== snapshot.context) {
      today.contextTransitions++;
    }
  }
  
  // Dominant context
  const ctxCounts: Record<string, number> = {};
  for (const s of today.snapshots) {
    ctxCounts[s.context] = (ctxCounts[s.context] || 0) + 1;
  }
  today.dominantContext = Object.entries(ctxCounts).sort((a, b) => b[1] - a[1])[0][0] as BehavioralContext;
  
  // Peak hours
  const hourCounts: Record<number, number> = {};
  for (const s of today.snapshots) hourCounts[s.hourOfDay] = (hourCounts[s.hourOfDay] || 0) + 1;
  today.peakHours = Object.entries(hourCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => Number(e[0]));
  
  // Update context patterns
  const cp = state.contextPatterns[context];
  cp.frequency++;
  if (!cp.avgHours.includes(hourOfDay)) cp.avgHours.push(hourOfDay);
  cp.avgMoodVector = cp.avgMoodVector.map((v, i) => v * 0.95 + moodVector[i] * 0.05);
  
  // Update mood baseline (EMA)
  state.moodBaseline = state.moodBaseline.map((v, i) => v * 0.99 + moodVector[i] * 0.01);
  
  // Mood drift
  const drift = vectorDistance(moodVector, state.moodBaseline);
  if (!state.moodDriftHistory.length || state.moodDriftHistory[state.moodDriftHistory.length - 1].date !== dateStr) {
    state.moodDriftHistory.push({ date: dateStr, drift });
  } else {
    state.moodDriftHistory[state.moodDriftHistory.length - 1].drift = drift;
  }
  
  saveTemporalState(state);
  return { snapshot, context, moodVector };
}

// ─── Rapport Generation (3x/week for ePsychogram) ────────────

export function shouldGenerateRapport(): boolean {
  const state = loadTemporalState();
  const now = new Date();
  const today = now.toISOString().split("T")[0];
  
  // Reset weekly counter on Monday
  if (now.getDay() === 1 && state.lastRapportDate !== today) {
    state.rapportsThisWeek = 0;
    saveTemporalState(state);
  }
  
  // Max 3 rapports per week
  if (state.rapportsThisWeek >= 3) return false;
  
  // Don't generate more than 1 per day
  if (state.lastRapportDate === today) return false;
  
  // Need at least 3 daily profiles
  return state.dailyProfiles.length >= 3;
}

export function generateRapport(): WeeklyRapport | null {
  const state = loadTemporalState();
  if (!shouldGenerateRapport()) return null;
  
  const now = new Date();
  const recentDays = state.dailyProfiles.slice(-7);
  
  if (recentDays.length < 2) return null;
  
  // Mood trend analysis
  const recentMoods = recentDays.map(d => d.avgMoodVector);
  const firstHalf = avgVector(recentMoods.slice(0, Math.floor(recentMoods.length / 2)));
  const secondHalf = avgVector(recentMoods.slice(Math.floor(recentMoods.length / 2)));
  const trendDrift = vectorDistance(firstHalf, secondHalf);
  
  // Energy & stress trends
  const energyTrend = secondHalf[0] - firstHalf[0];
  const stressTrend = secondHalf[2] - firstHalf[2];
  
  let moodTrend: WeeklyRapport["moodTrend"] = "stable";
  if (trendDrift > 0.15) moodTrend = "volatile";
  else if (energyTrend > 0.05 && stressTrend < -0.03) moodTrend = "improving";
  else if (energyTrend < -0.05 || stressTrend > 0.05) moodTrend = "declining";
  
  // Dominant contexts
  const contextFreq: Record<string, number> = {};
  for (const d of recentDays) {
    contextFreq[d.dominantContext] = (contextFreq[d.dominantContext] || 0) + 1;
  }
  const dominantContexts = Object.entries(contextFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(e => e[0] as BehavioralContext);
  
  // Stress indicators
  const stressIndicators: string[] = [];
  const avgStress = recentMoods.reduce((s, v) => s + v[2], 0) / recentMoods.length;
  if (avgStress > 0.6) stressIndicators.push("Erhöhtes Stressniveau");
  if (stressTrend > 0.1) stressIndicators.push("Stress steigend");
  const avgEnergy = recentMoods.reduce((s, v) => s + v[0], 0) / recentMoods.length;
  if (avgEnergy < 0.3) stressIndicators.push("Niedrige Energie");
  
  // Context transitions
  const avgTransitions = recentDays.reduce((s, d) => s + d.contextTransitions, 0) / recentDays.length;
  if (avgTransitions > 5) stressIndicators.push("Häufige Kontextwechsel");
  
  // Behavioral shifts
  const behavioralShifts: string[] = [];
  if (trendDrift > 0.1) behavioralShifts.push(`Stimmungsdrift: ${(trendDrift * 100).toFixed(1)}%`);
  if (Math.abs(energyTrend) > 0.05) {
    behavioralShifts.push(`Energie ${energyTrend > 0 ? "steigend" : "fallend"}: ${(Math.abs(energyTrend) * 100).toFixed(1)}%`);
  }
  
  // Track fusion score (how consistent all tracks are)
  const allSnapshots = recentDays.flatMap(d => d.snapshots);
  const avgEdna = allSnapshots.reduce((s, snap) => s + snap.ednaConfidence, 0) / (allSnapshots.length || 1);
  const avgChladni = allSnapshots.reduce((s, snap) => s + snap.chladniCoherence, 0) / (allSnapshots.length || 1);
  const avgWaldo = allSnapshots.reduce((s, snap) => s + snap.waldoCertainty, 0) / (allSnapshots.length || 1);
  const trackFusionScore = (avgEdna + avgChladni + avgWaldo) / 3;
  
  // Context stability
  const contextStability = 1 - Math.min(1, avgTransitions / 10);
  
  // Summary
  const contextLabel: Record<BehavioralContext, string> = {
    home: "Zuhause", work: "Arbeit", transit: "Unterwegs", outdoor: "Draussen", unknown: "Unbestimmt"
  };
  const summary = [
    `Woche ${now.toISOString().split("T")[0]}: Stimmungstrend ${
      moodTrend === "improving" ? "↑ verbessernd" : 
      moodTrend === "declining" ? "↓ abnehmend" : 
      moodTrend === "volatile" ? "↕ volatil" : "→ stabil"
    }.`,
    `Hauptkontext: ${dominantContexts.map(c => contextLabel[c]).join(", ")}.`,
    `Track-Fusion: ${(trackFusionScore * 100).toFixed(1)}%.`,
    stressIndicators.length ? `⚠ ${stressIndicators.join(", ")}.` : "Keine Stressindikatoren.",
  ].join(" ");
  
  const rapport: WeeklyRapport = {
    id: `rapport-${Date.now().toString(36)}`,
    generatedAt: Date.now(),
    weekStart: recentDays[0]?.date || now.toISOString().split("T")[0],
    moodTrend,
    dominantContexts,
    stressIndicators,
    behavioralShifts,
    recommendations: generateRecommendations(moodTrend, stressIndicators, avgEnergy, avgStress),
    moodDrift: trendDrift,
    contextStability,
    trackFusionScore,
    summary,
  };
  
  state.weeklyRapports.push(rapport);
  state.lastRapportDate = now.toISOString().split("T")[0];
  state.rapportsThisWeek++;
  saveTemporalState(state);
  
  return rapport;
}

function generateRecommendations(
  trend: string, stressIndicators: string[], avgEnergy: number, avgStress: number
): string[] {
  const recs: string[] = [];
  if (trend === "declining") recs.push("Verhaltensänderung detektiert — engmaschigere Analyse empfohlen");
  if (avgStress > 0.6) recs.push("Stress-Level erhöht — Muster auf Burnout-Indikatoren prüfen");
  if (avgEnergy < 0.3) recs.push("Energie persistierend niedrig — Schlafmuster-Korrelation prüfen");
  if (stressIndicators.length > 2) recs.push("Multiple Stressindikatoren — psychologische Gesamtbewertung anpassen");
  if (!recs.length) recs.push("Alle Parameter im Normbereich — Standard-Monitoring fortführen");
  return recs;
}

// ─── Getters ──────────────────────────────────────────────────

export function getLatestRapports(count = 5): WeeklyRapport[] {
  const state = loadTemporalState();
  return state.weeklyRapports.slice(-count);
}

export function getMoodDriftHistory(): Array<{ date: string; drift: number }> {
  const state = loadTemporalState();
  return state.moodDriftHistory;
}

export function getContextDistribution(): Record<BehavioralContext, number> {
  const state = loadTemporalState();
  return {
    home: state.contextPatterns.home.frequency,
    work: state.contextPatterns.work.frequency,
    transit: state.contextPatterns.transit.frequency,
    outdoor: state.contextPatterns.outdoor.frequency,
    unknown: state.contextPatterns.unknown.frequency,
  };
}

export function getCurrentMoodBaseline(): number[] {
  return loadTemporalState().moodBaseline;
}

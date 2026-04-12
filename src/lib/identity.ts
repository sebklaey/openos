// Identity Crystallization System — Device-Independent
// 
// Uses ONLY universal behavioral signals that produce identical
// results on any device: PC, Mac, iPhone, Android.
// NO device-specific sensors (accelerometer, touch pressure, etc.).
//
// ALL identity data is signed via GaslessText contract — 
// cryptographic signatures, completely free, Web4 sovereign.
//
// Phases: collecting → forming → stabilizing → crystallized
import { scopedGet, scopedSet } from "./scoped-storage";

import { storeHashCnsa } from "./gasless-text";
import { autoSign } from "./auto-sign";

/**
 * 13 Universal Behavioral Signals
 * Every signal here works identically on every device with a screen,
 * pointer (mouse or touch), and keyboard (physical or virtual).
 */
export const IDENTITY_KEYS = [
  "timingDistribution",  // Keystroke/tap timing patterns
  "timingEntropy",       // Randomness in interaction timing
  "autocorrelation",     // Repetitive behavioral patterns
  "naturalDrift",        // How behavior drifts over time
  "pathCurvature",       // Mouse/finger movement curves
  "speedVariation",      // Pointer speed changes
  "scrollBehavior",      // Scroll pattern (speed, distance, pauses)
  "clickDuration",       // How long clicks/taps are held
  "readingPauses",       // Pause patterns while reading
  "interactionMap",      // Where on screen interactions concentrate
  "corrections",         // Backspace/undo correction patterns
  "typingBursts",        // Typing burst cadence
  "eventRate",           // Overall interaction frequency
] as const;

export const CORE_KEYS = [
  "timingDistribution","timingEntropy","autocorrelation","naturalDrift",
  "corrections","typingBursts","eventRate","speedVariation",
] as const;

/**
 * Signal weights — tuned for cross-device consistency.
 * High-weight signals are the most stable across devices.
 */
export const SIGNAL_WEIGHTS: Record<string, number> = {
  timingDistribution: 3.0,
  timingEntropy: 3.0,
  autocorrelation: 2.5,
  naturalDrift: 2.5,
  corrections: 2.5,
  typingBursts: 2.5,
  eventRate: 2.0,
  speedVariation: 2.0,
  scrollBehavior: 1.5,
  readingPauses: 1.5,
  pathCurvature: 1.0,
  clickDuration: 1.0,
  interactionMap: 0.8,
};

export const MIN_TIME_SEC = 45;
export const MIN_EVENTS = 200;
export const MIN_ACTIVE_SIGNALS = 7;
export const MIN_CORE_SIGNALS = 5;
export const MIN_MEAN_CONFIDENCE = 0.55;
export const STABILITY_SNAPSHOTS = 8;
export const STABILITY_THRESHOLD = 0.97;

/**
 * Match thresholds — single threshold for all devices.
 * Since identity is purely behavioral, there's no "same device"
 * vs "cross device" distinction anymore.
 */
export const MATCH_THRESHOLD = 0.93;
export const STORAGE_KEY = "edna-identity-vault";

export type Phase = "collecting" | "forming" | "stabilizing" | "crystallized";
export type IdentityState = "scanning" | "new" | "recognized";

export interface Requirements {
  time: boolean; timeSec: number;
  events: boolean; eventCount: number;
  activeSignals: boolean; activeCount: number;
  coreSignals: boolean; coreCount: number;
  meanConf: boolean; meanConfValue: number;
  stable: boolean; stableCount: number;
}

export interface StoredIdentity {
  name: string;
  weightedVector: number[];
  rawVector: number[];
  createdAt: number;
  lastSeen: number;
  visits: number;
  devices: string[];
}

const PREFIXES = ["Echo","Nova","Flux","Drift","Pulse","Vox","Nyx","Rune","Aura","Zen",
  "Hex","Lyra","Onyx","Iris","Volt","Cipher","Prism","Glitch","Haze","Shard",
  "Phantom","Orbit","Nexus","Aria","Blaze","Crest","Dusk","Ember","Frost","Glyph"];
const SUFFIXES = ["Walker","Weaver","Singer","Keeper","Runner","Dancer","Dreamer","Finder","Seeker","Maker",
  "Rider","Caster","Diver","Spark","Storm","Shade","Wind","Flow","Tide","Bloom",
  "Wing","Stone","Fern","Ray","Mist","Star","Vale","Thorn","Reed","Forge"];

export function generateName(vec: number[]): string {
  let seed = 0;
  for (let i = 0; i < vec.length; i++) {
    seed += Math.floor(vec[i] * 1000) * (i + 1);
    seed = ((seed << 5) - seed + Math.floor(vec[i] * 7919)) | 0;
  }
  seed = Math.abs(seed);
  return `${PREFIXES[seed % PREFIXES.length]}${SUFFIXES[Math.floor(seed / PREFIXES.length) % SUFFIXES.length]}_${(seed % 900) + 100}`;
}

export function getWeightedVector(sig: EDNASignals): number[] {
  return IDENTITY_KEYS.map(k => (typeof sig[k] === "number" ? sig[k]! : 0) * (SIGNAL_WEIGHTS[k] || 1));
}

export function getRawVector(sig: EDNASignals): number[] {
  return IDENTITY_KEYS.map(k => typeof sig[k] === "number" ? sig[k]! : 0);
}

export function cosSim(a: number[], b: number[]): number {
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i]; }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

export function detectDevice(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Mobi|Android/i.test(ua)) return "mobile";
  if (/Tablet|iPad/i.test(ua)) return "tablet";
  return "desktop";
}

export function loadVault(): StoredIdentity[] {
  try {
    const raw = scopedGet(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function saveVault(vault: StoredIdentity[]) {
  try { scopedSet(STORAGE_KEY, JSON.stringify(vault)); } catch {}
}

/**
 * Sign identity data via GaslessText — completely free, Web4.
 * Every identity event gets a cryptographic signature as proof.
 */
async function signIdentityEvent(eventType: string, name: string, vector: number[], matchScore?: number) {
  try {
    const vectorHash = vector.slice(0, 6).map(v => v.toFixed(4)).join("|");
    const data = `identity-${eventType}|${name}|${vectorHash}|${matchScore?.toFixed(4) || "0"}|${Date.now()}`;
    const result = await storeHashCnsa("0x0000000000000000000000000000000000000000", data);
    if (result.success) {
      console.log(`[Identity] ${eventType} signed: ${result.sigHash?.slice(0, 18)} (0 gas, Web4)`);
    }
  } catch (err) {
    console.warn("[Identity] Sign failed (non-blocking):", err);
  }
}

/**
 * Resolve identity — purely behavioral, device-independent.
 * Uses a single match threshold since all signals are universal.
 * Every resolution is signed via GaslessText (0 gas).
 */
export function resolveIdentity(
  sig: EDNASignals,
  weighted: number[],
  lockedName?: string | null
): { state: IdentityState; name: string; matchScore: number; matchType: string; knownCount: number } {
  const vault = loadVault();

  // ── LOCKED MODE: Device has a genesis lock → ONLY match against that identity ──
  if (lockedName) {
    const locked = vault.find(id => id.name === lockedName);
    if (locked && locked.weightedVector) {
      const sim = cosSim(weighted, locked.weightedVector);
      // Always update the locked identity's vector (adaptive learning)
      locked.weightedVector = locked.weightedVector.map((v, i) => v * 0.7 + weighted[i] * 0.3);
      locked.rawVector = getRawVector(sig);
      locked.lastSeen = Date.now();
      locked.visits = (locked.visits || 1) + 1;
      locked.devices = [...new Set([...(locked.devices || []), detectDevice()])];
      saveVault(vault);

      if (sim >= MATCH_THRESHOLD) {
        signIdentityEvent("recognized", locked.name, weighted, sim);
        autoSign("edna", locked.name, { event: "recognized", score: sim, vector: weighted.slice(0, 6) });
        return { state: "recognized", name: locked.name, matchScore: sim, matchType: "behavioral", knownCount: vault.length };
      }
      // Below threshold but locked → return scanning, NEVER create new identity
      return { state: "scanning", name: locked.name, matchScore: sim, matchType: "behavioral-locked", knownCount: vault.length };
    }
    // Locked name not in vault yet → create it (first session after genesis)
    vault.push({
      name: lockedName,
      weightedVector: weighted,
      rawVector: getRawVector(sig),
      createdAt: Date.now(),
      lastSeen: Date.now(),
      visits: 1,
      devices: [detectDevice()],
    });
    saveVault(vault);
    signIdentityEvent("locked-init", lockedName, weighted);
    return { state: "new", name: lockedName, matchScore: 0, matchType: "locked-init", knownCount: vault.length };
  }

  // ── UNLOCKED MODE: No genesis lock → match best or create new ──
  let bestMatch: StoredIdentity | null = null;
  let bestScore = 0;

  for (const identity of vault) {
    if (!identity.weightedVector) continue;
    const sim = cosSim(weighted, identity.weightedVector);
    if (sim > bestScore) { bestScore = sim; bestMatch = identity; }
  }

  if (bestScore >= MATCH_THRESHOLD && bestMatch) {
    bestMatch.weightedVector = bestMatch.weightedVector.map((v, i) => v * 0.7 + weighted[i] * 0.3);
    bestMatch.rawVector = getRawVector(sig);
    bestMatch.lastSeen = Date.now();
    bestMatch.visits = (bestMatch.visits || 1) + 1;
    bestMatch.devices = [...new Set([...(bestMatch.devices || []), detectDevice()])];
    saveVault(vault);
    
    signIdentityEvent("recognized", bestMatch.name, weighted, bestScore);
    autoSign("edna", bestMatch.name, { event: "recognized", score: bestScore, vector: weighted.slice(0, 6) });
    
    return { state: "recognized", name: bestMatch.name, matchScore: bestScore, matchType: "behavioral", knownCount: vault.length };
  }

  const name = generateName(weighted);
  vault.push({
    name,
    weightedVector: weighted,
    rawVector: getRawVector(sig),
    createdAt: Date.now(),
    lastSeen: Date.now(),
    visits: 1,
    devices: [detectDevice()],
  });
  saveVault(vault);
  
  signIdentityEvent("new-identity", name, weighted);
  autoSign("edna", name, { event: "new-identity", vector: weighted.slice(0, 6) });
  
  return { state: "new", name, matchScore: 0, matchType: "", knownCount: vault.length };
}

/**
 * Sign a learning refinement via GaslessText — called during continuous learning.
 * Completely free, Web4 sovereign.
 */
export async function signLearningRefinement(name: string, vector: number[], matchScore: number) {
  await signIdentityEvent("learning-refinement", name, vector, matchScore);
}

export const INITIAL_REQUIREMENTS: Requirements = {
  time: false, timeSec: 0, events: false, eventCount: 0,
  activeSignals: false, activeCount: 0, coreSignals: false, coreCount: 0,
  meanConf: false, meanConfValue: 0, stable: false, stableCount: 0,
};

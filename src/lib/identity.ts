// Identity Crystallization System
// Phases: collecting → forming → stabilizing → crystallized

export const IDENTITY_KEYS = [
  "timingDistribution","timingEntropy","autocorrelation","naturalDrift",
  "pathCurvature","speedVariation","scrollBehavior","deviceMotion","contactArea",
  "clickDuration","readingPauses","interactionMap","corrections","typingBursts","eventRate",
] as const;

export const CORE_KEYS = [
  "timingDistribution","timingEntropy","autocorrelation","naturalDrift",
  "corrections","typingBursts","eventRate","speedVariation",
] as const;

export const SIGNAL_WEIGHTS: Record<string, number> = {
  timingDistribution: 3.0, timingEntropy: 3.0, autocorrelation: 2.5, naturalDrift: 2.5,
  corrections: 2.5, typingBursts: 2.5, eventRate: 2.0, speedVariation: 2.0,
  scrollBehavior: 1.5, readingPauses: 1.5, pathCurvature: 1.0, clickDuration: 1.0,
  interactionMap: 0.8, contactArea: 0.3, deviceMotion: 0.3,
};

export const MIN_TIME_SEC = 45;
export const MIN_EVENTS = 200;
export const MIN_ACTIVE_SIGNALS = 8;
export const MIN_CORE_SIGNALS = 5;
export const MIN_MEAN_CONFIDENCE = 0.55;
export const STABILITY_SNAPSHOTS = 8;
export const STABILITY_THRESHOLD = 0.97;
export const MATCH_SAME_DEVICE = 0.93;
export const MATCH_CROSS_DEVICE = 0.85;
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
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

export function saveVault(vault: StoredIdentity[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(vault)); } catch {}
}

export function resolveIdentity(
  sig: EDNASignals,
  weighted: number[]
): { state: IdentityState; name: string; matchScore: number; matchType: string; knownCount: number } {
  const vault = loadVault();
  let bestMatch: StoredIdentity | null = null;
  let bestScore = 0;

  for (const identity of vault) {
    if (!identity.weightedVector) continue;
    const sim = cosSim(weighted, identity.weightedVector);
    if (sim > bestScore) { bestScore = sim; bestMatch = identity; }
  }

  const isSame = bestScore >= MATCH_SAME_DEVICE;
  const isCross = !isSame && bestScore >= MATCH_CROSS_DEVICE;

  if ((isSame || isCross) && bestMatch) {
    bestMatch.weightedVector = bestMatch.weightedVector.map((v, i) => v * 0.7 + weighted[i] * 0.3);
    bestMatch.rawVector = getRawVector(sig);
    bestMatch.lastSeen = Date.now();
    bestMatch.visits = (bestMatch.visits || 1) + 1;
    bestMatch.devices = [...new Set([...(bestMatch.devices || []), detectDevice()])];
    saveVault(vault);
    return { state: "recognized", name: bestMatch.name, matchScore: bestScore, matchType: isCross ? "cross-device" : "same-device", knownCount: vault.length };
  }

  const name = generateName(weighted);
  vault.push({ name, weightedVector: weighted, rawVector: getRawVector(sig), createdAt: Date.now(), lastSeen: Date.now(), visits: 1, devices: [detectDevice()] });
  saveVault(vault);
  return { state: "new", name, matchScore: 0, matchType: "", knownCount: vault.length };
}

export const INITIAL_REQUIREMENTS: Requirements = {
  time: false, timeSec: 0, events: false, eventCount: 0,
  activeSignals: false, activeCount: 0, coreSignals: false, coreCount: 0,
  meanConf: false, meanConfValue: 0, stable: false, stableCount: 0,
};

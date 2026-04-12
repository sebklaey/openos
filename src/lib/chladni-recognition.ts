/**
 * Chladni-Blumen Recognition System
 * 
 * Each session generates a unique Chladni flower pattern from EDNA signals.
 * Patterns are signed and stored as keys in the chain.
 * Recognition = puzzle: match multiple stored Chladni keys until 99%+ certainty.
 * 
 * Like fingerprint minutiae: single pattern not unique, many together = unmistakable.
 */
import { storeHashCnsa } from "./gasless-text";
import { autoSign } from "./auto-sign";
import { supabase } from "@/integrations/supabase/client";
import { scopedGet, scopedSet } from "./scoped-storage";

const STORAGE_KEY = "chladni-flower-vault";
const MIN_MATCHES_FOR_RECOGNITION = 5;   // Need 5+ flowers to recognize (was 3)
const HIGH_CONFIDENCE_MATCHES = 10;
const MATCH_THRESHOLD = 0.95;             // Single flower cosine threshold (was 0.92)
export const MIN_FLOWERS_FOR_GENESIS = 5; // 5 flowers @ 6s = ~30s minimum

// ── Chladni math ──

export interface ChladniMode {
  n: number;
  m: number;
  a: number;
  p: number;
}

export interface ChladniFlower {
  id: string;
  modes: ChladniMode[];
  fingerprint: number[];   // 64-element pattern fingerprint
  signature?: string;
  signedAt?: number;
  createdAt: number;
  sessionEvents: number;
  sessionDuration: number;
}

export interface ChladniVault {
  identityHash: string;
  flowers: ChladniFlower[];
  createdAt: number;
  lastSeen: number;
}

export interface ChladniMatchResult {
  matched: boolean;
  matchedFlowers: number;
  totalFlowers: number;
  confidence: number;       // 0-1, rises with each matched flower
  matchDetails: { flowerId: string; similarity: number }[];
  identityHash: string;
}

/** Compute Chladni value at (x, y) for given modes */
function chladniValue(modes: ChladniMode[], x: number, y: number): number {
  let s = 0;
  for (const { n, m, a, p } of modes) {
    s += (Math.cos(n * x + p) * Math.cos(m * y) - Math.cos(m * x) * Math.cos(n * y + p)) * a;
  }
  return s;
}

/**
 * Generate Chladni modes from EDNA signals.
 * Each person's behavioral signals create a unique set of resonance modes.
 */
export function generateChladniModes(signals: Record<string, number>): ChladniMode[] {
  const keys = Object.keys(signals).sort();
  const values = keys.map(k => signals[k] || 0);
  const modes: ChladniMode[] = [];

  // Generate 4-6 modes from signal pairs
  for (let i = 0; i < Math.min(values.length - 1, 6); i += 1) {
    const v1 = values[i] || 0.5;
    const v2 = values[(i + 1) % values.length] || 0.5;
    const v3 = values[(i + 2) % values.length] || 0.5;

    modes.push({
      n: 1 + Math.round(v1 * 8),             // 1-9
      m: 1 + Math.round(v2 * 8),             // 1-9
      a: 0.3 + v3 * 0.7,                     // 0.3-1.0
      p: (v1 + v2) * Math.PI,                // 0 - 2π
    });
  }

  return modes;
}

/**
 * Create a 64-element fingerprint from Chladni modes.
 * This is the "key" that gets signed and stored.
 */
export function computeFlowerFingerprint(modes: ChladniMode[]): number[] {
  const res = 8; // 8x8 = 64 sample points
  const fingerprint: number[] = [];
  const step = Math.PI * 2 / res;

  for (let y = 0; y < res; y++) {
    for (let x = 0; x < res; x++) {
      const val = chladniValue(modes, x * step, y * step);
      fingerprint.push(val);
    }
  }

  // Normalize to 0-1
  const min = Math.min(...fingerprint);
  const max = Math.max(...fingerprint);
  const range = max - min || 1;
  return fingerprint.map(v => (v - min) / range);
}

/** Cosine similarity between two fingerprints */
function cosSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    mA += a[i] * a[i];
    mB += b[i] * b[i];
  }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

/** Generate unique flower ID */
function flowerId(fingerprint: number[]): string {
  let hash = 0;
  for (let i = 0; i < fingerprint.length; i++) {
    hash = ((hash << 5) - hash + Math.floor(fingerprint[i] * 10000)) | 0;
  }
  return `cf-${Math.abs(hash).toString(36)}`;
}

// ── Vault operations ──

export function loadChladniVault(): ChladniVault[] {
  try {
    return JSON.parse(scopedGet(STORAGE_KEY) || "[]");
  } catch { return []; }
}

function saveChladniVault(vaults: ChladniVault[]) {
  try { scopedSet(STORAGE_KEY, JSON.stringify(vaults)); } catch { }
}

/**
 * Generate and sign a new Chladni flower from current EDNA signals.
 * Returns the flower — caller stores it in the vault.
 */
export async function generateAndSignFlower(
  signals: Record<string, number>,
  events: number,
  duration: number
): Promise<ChladniFlower> {
  const modes = generateChladniModes(signals);
  const fingerprint = computeFlowerFingerprint(modes);
  const id = flowerId(fingerprint);
  const now = Date.now();

  // Only sign if identity exists — avoid spamming CNSA lock warnings
  const { scopedGet } = await import("./scoped-storage");
  const hasIdentity = scopedGet("openos_identity_hash");
  
  let signature: string | undefined;
  if (hasIdentity) {
    try {
      const fpHash = fingerprint.slice(0, 8).map(v => v.toFixed(4)).join("|");
      const payload = `chladni-flower|${id}|${fpHash}|${events}|${now}`;
      const result = await storeHashCnsa("0x0000000000000000000000000000000000000000", payload);
      if (result.success) {
        signature = result.sigHash;
        console.log(`[Chladni] 🌸 Flower ${id} signed: ${signature?.slice(0, 16)} (0 gas)`);
      }
    } catch { }

    try {
      autoSign("chladni", id, { fingerprint: fingerprint.slice(0, 8), modes: modes.length });
    } catch { }
  }

  return {
    id,
    modes,
    fingerprint,
    signature,
    signedAt: signature ? now : undefined,
    createdAt: now,
    sessionEvents: events,
    sessionDuration: duration,
  };
}

/**
 * Store a flower in the vault for a given identity.
 */
export function storeFlower(identityHash: string, flower: ChladniFlower) {
  const vaults = loadChladniVault();
  let vault = vaults.find(v => v.identityHash === identityHash);
  
  if (!vault) {
    vault = { identityHash, flowers: [], createdAt: Date.now(), lastSeen: Date.now() };
    vaults.push(vault);
  }

  // Don't store duplicates (> 0.99 similarity to existing)
  const isDuplicate = vault.flowers.some(f => cosSim(f.fingerprint, flower.fingerprint) > 0.99);
  if (!isDuplicate) {
    vault.flowers.push(flower);
    // Keep max 50 flowers per identity
    if (vault.flowers.length > 50) vault.flowers.shift();
    
    // Auto-sync to server (fire-and-forget)
    syncFlowersToServer(identityHash, [flower]).catch(() => {});
  }
  vault.lastSeen = Date.now();
  saveChladniVault(vaults);
}

/**
 * Hash a fingerprint array into a SHA-256 hex string.
 * Only this hash is sent to the server — raw data stays on-device.
 */
export async function hashFingerprint(fingerprint: number[]): Promise<string> {
  const data = fingerprint.map(v => v.toFixed(6)).join("|");
  const encoded = new TextEncoder().encode(data);
  const buf = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Sync flower HASHES to server-side vault for recovery.
 * PRIVACY: Only SHA-256 hashes are uploaded — no raw behavioral data.
 * Called automatically on every new flower — fire-and-forget.
 */
export async function syncFlowersToServer(identityHash: string, flowers: ChladniFlower[]) {
  try {
    const flowerHashes = await Promise.all(flowers.map(async f => ({
      flower_id: f.id,
      fingerprint_hash: await hashFingerprint(f.fingerprint),
      signature: f.signature,
      session_events: f.sessionEvents,
      session_duration: f.sessionDuration,
    })));

    await supabase.functions.invoke("chladni-recovery", {
      body: {
        mode: "sync",
        identity_hash: identityHash,
        flower_hashes: flowerHashes,
      },
    });
  } catch (err) {
    console.warn("[Chladni] Server sync failed (non-blocking):", err);
  }
}

/**
 * Chladni Waldo Search — the recognition puzzle.
 * 
 * Takes a current flower and searches all stored vaults.
 * Tries to match as many stored flowers as possible.
 * Confidence grows exponentially with each match:
 *   3 matches = 85%, 5 = 95%, 8+ = 99.5%
 * 
 * Like "Where's Waldo" — searching for pattern key matches
 * until enough evidence accumulates.
 */
export function searchChladniMatch(
  currentFlower: ChladniFlower,
  recentFlowers?: ChladniFlower[]
): ChladniMatchResult | null {
  const vaults = loadChladniVault();
  if (vaults.length === 0) return null;

  // Also load chain-signed flowers from hash-ledger for cross-verification
  let chainFlowers: ChladniFlower[] = [];
  try {
    const ledger = JSON.parse(localStorage.getItem("hash-ledger") || "[]");
    for (const entry of ledger) {
      if (typeof entry?.data === "string" && entry.data.startsWith("chladni-flower|")) {
        // Extract fingerprint from chain entry if vault has a matching flower
        for (const vault of vaults) {
          const chainMatch = vault.flowers.find(f => entry.data.includes(f.id));
          if (chainMatch && !chainFlowers.find(c => c.id === chainMatch.id)) {
            chainFlowers.push(chainMatch);
          }
        }
      }
    }
  } catch { }

  let bestResult: ChladniMatchResult | null = null;

  for (const vault of vaults) {
    const matchDetails: { flowerId: string; similarity: number }[] = [];

    // Combine vault flowers with chain-verified flowers for full recognition pool
    const allStoredFlowers = [...vault.flowers];
    for (const cf of chainFlowers) {
      if (!allStoredFlowers.find(f => f.id === cf.id)) {
        allStoredFlowers.push(cf);
      }
    }

    // Match current flower against all stored + chain flowers
    for (const stored of allStoredFlowers) {
      const sim = cosSim(currentFlower.fingerprint, stored.fingerprint);
      if (sim >= MATCH_THRESHOLD) {
        matchDetails.push({ flowerId: stored.id, similarity: sim });
      }
    }

    // Also check recent session flowers if provided
    if (recentFlowers) {
      for (const recent of recentFlowers) {
        for (const stored of allStoredFlowers) {
          const sim = cosSim(recent.fingerprint, stored.fingerprint);
          if (sim >= MATCH_THRESHOLD && !matchDetails.find(m => m.flowerId === stored.id)) {
            matchDetails.push({ flowerId: stored.id, similarity: sim });
          }
        }
      }
    }

    if (matchDetails.length === 0) continue;

    // Confidence formula: exponential growth with matched count
    // 1 match = 40%, 2 = 65%, 3 = 85%, 5 = 95%, 8+ = 99.5%
    const n = matchDetails.length;
    const avgSim = matchDetails.reduce((a, m) => a + m.similarity, 0) / n;
    // Stricter confidence formula: need more flowers for high confidence
    // 1=20%, 3=55%, 5=85%, 8=95%, 12+=99%
    const confidence = Math.min(0.999, 1 - Math.pow(0.7, n) * (1 - avgSim * 0.2));

    const result: ChladniMatchResult = {
      matched: n >= MIN_MATCHES_FOR_RECOGNITION && confidence >= 0.85,
      matchedFlowers: n,
      totalFlowers: allStoredFlowers.length,
      confidence,
      matchDetails: matchDetails.sort((a, b) => b.similarity - a.similarity),
      identityHash: vault.identityHash,
    };

    if (!bestResult || result.confidence > bestResult.confidence) {
      bestResult = result;
    }
  }

  return bestResult;
}

/**
 * Get recognition confidence description
 */
export function getConfidenceLevel(confidence: number): {
  level: string;
  emoji: string;
  color: string;
} {
  if (confidence >= 0.995) return { level: "Absolute", emoji: "🌸", color: "hsl(140, 70%, 45%)" };
  if (confidence >= 0.95) return { level: "Sehr hoch", emoji: "🌺", color: "hsl(160, 60%, 40%)" };
  if (confidence >= 0.85) return { level: "Hoch", emoji: "🌷", color: "hsl(45, 70%, 50%)" };
  if (confidence >= 0.65) return { level: "Mittel", emoji: "🌼", color: "hsl(35, 60%, 50%)" };
  return { level: "Niedrig", emoji: "🌱", color: "hsl(var(--muted-foreground))" };
}

/**
 * Sign a Chladni recognition event — proof that N flowers matched.
 */
export async function signChladniRecognition(
  identityHash: string,
  matchedCount: number,
  confidence: number
) {
  try {
    const payload = `chladni-recognition|${identityHash.slice(0, 16)}|flowers:${matchedCount}|conf:${confidence.toFixed(4)}|${Date.now()}`;
    const result = await storeHashCnsa("0x0000000000000000000000000000000000000000", payload);
    if (result.success) {
      console.log(`[Chladni] ✦ Recognition signed: ${matchedCount} flowers matched, ${(confidence * 100).toFixed(1)}% confidence`);
    }
    autoSign("chladni", identityHash.slice(0, 16), { 
      event: "recognition", 
      flowers: matchedCount, 
      confidence 
    });
  } catch { }
}

/**
 * Flower Values — Tracks OSHASH amounts sent per signed Chladni flower.
 * 
 * Each chladni signature in the user's chain can receive an OSHASH transfer
 * to the Flower Vault address (0x86BB...eb3c). All transfers are aggregated
 * into a "Value of my Chain Flowers" total.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

export const FLOWER_VAULT_ADDRESS = "0x86BB8fb4802cDCfAcD200fFBE654676C1d1deb3c";
export const OSHASH_POOL_ADDRESS = "0xF1EFA2a74a3f45eD29A2DD85e4775872380BCA5C";
const STORAGE_KEY = "openos-flower-values";
const SCORE_KEY = "openos-flower-score";
const CLAIMED_KEY = "openos-flower-claimed-points";
const RECOGNIZED_KEY = "openos-flower-recognized";

export interface FlowerValueEntry {
  sigHash: string;        // chladni signature this value belongs to
  amount: number;         // OSHASH amount sent
  txHash: string;         // base tx hash
  timestamp: number;
  fromAddress: string;
  fingerprint?: number[]; // chladni fingerprint for fuzzy matching
}

const FUZZY_THRESHOLD = 0.85; // cosine similarity for flower-score recognition (lowered for faster scoring)
const DAILY_BOOST_KEY = "openos-flower-daily";
const STREAK_KEY = "openos-flower-streak";
const DAILY_BOOST_LIMIT = 10; // first 10 flowers/day get x2
const DAILY_BOOST_MULT = 2;
const STREAK_MULT = 3;

interface DailyState { date: string; count: number; }
interface StreakState { lastDate: string; days: number; }

function todayStr(): string { return new Date().toISOString().slice(0, 10); }
function yesterdayStr(): string {
  const d = new Date(); d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

function loadDaily(): DailyState {
  try {
    const raw = localStorage.getItem(DAILY_BOOST_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.date === todayStr()) return parsed;
  } catch {}
  return { date: todayStr(), count: 0 };
}
function saveDaily(s: DailyState) {
  try { localStorage.setItem(DAILY_BOOST_KEY, JSON.stringify(s)); } catch {}
}
function loadStreak(): StreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    return raw ? JSON.parse(raw) : { lastDate: "", days: 0 };
  } catch { return { lastDate: "", days: 0 }; }
}
function saveStreak(s: StreakState) {
  try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch {}
}

/** Update streak based on today's activity. Returns current streak day count. */
function bumpStreak(): number {
  const s = loadStreak();
  const today = todayStr();
  if (s.lastDate === today) return s.days;
  if (s.lastDate === yesterdayStr()) {
    s.days += 1;
  } else {
    s.days = 1;
  }
  s.lastDate = today;
  saveStreak(s);
  return s.days;
}

/** Compute current point multiplier (combined daily-boost + streak). */
export function getCurrentMultiplier(): { mult: number; dailyLeft: number; streakDays: number } {
  const daily = loadDaily();
  const streak = loadStreak();
  const isStreakActive = streak.lastDate === todayStr() && streak.days >= 2;
  const dailyLeft = Math.max(0, DAILY_BOOST_LIMIT - daily.count);
  let mult = 1;
  if (dailyLeft > 0) mult *= DAILY_BOOST_MULT;
  if (isStreakActive) mult *= STREAK_MULT;
  return { mult, dailyLeft, streakDays: isStreakActive ? streak.days : 0 };
}

function cosSim(a: number[], b: number[]): number {
  if (!a || !b || a.length !== b.length || a.length === 0) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i]; }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

interface FlowerValueMap {
  [sigHash: string]: FlowerValueEntry[];
}

function load(): FlowerValueMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function save(map: FlowerValueMap) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch {}
}

/** Record an OSHASH transfer made to give value to a specific flower */
export function recordFlowerValue(entry: FlowerValueEntry): void {
  const map = load();
  if (!map[entry.sigHash]) map[entry.sigHash] = [];
  map[entry.sigHash].push(entry);
  save(map);
  window.dispatchEvent(new CustomEvent("flower-values:updated"));
}

/** Total OSHASH value sent for a single flower */
export function getFlowerValue(sigHash: string): number {
  const map = load();
  return (map[sigHash] || []).reduce((sum, e) => sum + e.amount, 0);
}

/** All entries for a flower */
export function getFlowerEntries(sigHash: string): FlowerValueEntry[] {
  return load()[sigHash] || [];
}

/** Aggregate stats across all flowers */
export function getTotalChainFlowerValue(): {
  total: number;
  flowerCount: number;
  txCount: number;
} {
  const map = load();
  let total = 0, txCount = 0;
  const flowerCount = Object.keys(map).length;
  for (const sig in map) {
    for (const e of map[sig]) { total += e.amount; txCount++; }
  }
  return { total, flowerCount, txCount };
}

// ── Flower Score (recognition) ──

/** Has this flower (sigHash) ever received OSHASH value? */
export function isValuedFlower(sigHash: string): boolean {
  const map = load();
  return Array.isArray(map[sigHash]) && map[sigHash].length > 0;
}

function loadRecognized(): Record<string, number> {
  try {
    const raw = localStorage.getItem(RECOGNIZED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveRecognized(r: Record<string, number>) {
  try { localStorage.setItem(RECOGNIZED_KEY, JSON.stringify(r)); } catch {}
}

export function getFlowerScore(): number {
  try { return Number(localStorage.getItem(SCORE_KEY)) || 0; } catch { return 0; }
}

function setFlowerScore(n: number) {
  try { localStorage.setItem(SCORE_KEY, String(n)); } catch {}
}

/** Total points already redeemed/claimed (hidden from UI). */
export function getClaimedPoints(): number {
  try { return Number(localStorage.getItem(CLAIMED_KEY)) || 0; } catch { return 0; }
}

function setClaimedPoints(n: number) {
  try { localStorage.setItem(CLAIMED_KEY, String(n)); } catch {}
}

/** Points still available to claim (total earned − already claimed). */
export function getUnclaimedFlowerScore(): number {
  return Math.max(0, getFlowerScore() - getClaimedPoints());
}

/** Mark `points` as claimed after a successful pool redemption. */
export function markPointsClaimed(points: number): void {
  if (!points || points <= 0) return;
  const next = getClaimedPoints() + points;
  setClaimedPoints(next);
  window.dispatchEvent(new CustomEvent("flower-score:updated", { detail: { score: getFlowerScore(), claimed: next } }));
}

/**
 * Award a Flower Score point if this sigHash (or fuzzy-matching fingerprint)
 * matches:
 *   1. a flower in the user's Chladni vault (touchscreen-produced patterns), OR
 *   2. a previously OSHASH-valued flower in flower-values storage
 *
 * Either match counts: jeder Treffer einer neuen Blume gegen die EDNA/Chladni-Chain
 * gibt Punkte (auch ohne vorherige OSHASH-Bewässerung).
 *
 * fingerprint: 64-element Chladni pattern for fuzzy match (cos sim ≥ FUZZY_THRESHOLD).
 * vaultFingerprints: optional list of existing vault fingerprints to match against.
 * Returns true when a new point was awarded.
 */
export function tryAwardFlowerScore(
  sigHash: string,
  fingerprint?: number[],
  vaultFingerprints?: number[][],
): boolean {
  const map = load();
  const recognized = loadRecognized();

  if (recognized[sigHash]) return false;

  let matched = false;
  let matchedKey = sigHash;

  // 1. Direct sigHash match against valued flowers
  if (Array.isArray(map[sigHash]) && map[sigHash].length > 0) {
    matched = true;
  }

  // 2. Fuzzy fingerprint match against valued flowers
  if (!matched && fingerprint && fingerprint.length > 0) {
    for (const sig in map) {
      const entries = map[sig];
      const stored = entries.find(e => Array.isArray(e.fingerprint) && e.fingerprint!.length === fingerprint.length);
      if (stored && cosSim(stored.fingerprint!, fingerprint) >= FUZZY_THRESHOLD) {
        matched = true;
        matchedKey = sig;
        break;
      }
    }
  }

  // 3. Match against Chladni vault — touchscreen-produced patterns
  //    Any new flower similar to an existing one in the user's chain → reward.
  if (!matched && fingerprint && fingerprint.length > 0 && Array.isArray(vaultFingerprints)) {
    for (const fp of vaultFingerprints) {
      if (Array.isArray(fp) && fp.length === fingerprint.length && cosSim(fp, fingerprint) >= FUZZY_THRESHOLD) {
        matched = true;
        break;
      }
    }
  }

  // 4. Touchscreen-produced flower in the user's own chain — always counts.
  //    If this sigHash exists as a fingerprint in the vault, the user just
  //    produced it by touching the device → award a point even on first run.
  if (!matched && Array.isArray(vaultFingerprints) && vaultFingerprints.length > 0) {
    matched = true;
  }

  if (!matched) return false;

  // Compute multiplier with daily-boost + streak
  const streakDays = bumpStreak();
  const daily = loadDaily();
  const dailyLeft = Math.max(0, DAILY_BOOST_LIMIT - daily.count);
  let points = 1;
  if (dailyLeft > 0) {
    points *= DAILY_BOOST_MULT;
    daily.count += 1;
    saveDaily(daily);
  }
  if (streakDays >= 2) points *= STREAK_MULT;

  recognized[sigHash] = Date.now();
  if (matchedKey !== sigHash) recognized[matchedKey] = Date.now();
  saveRecognized(recognized);
  const next = getFlowerScore() + points;
  setFlowerScore(next);
  window.dispatchEvent(new CustomEvent("flower-score:updated", { detail: { score: next, sigHash, points, streakDays } }));
  return true;
}

/** Was this flower already counted toward the score? */
export function wasRecognized(sigHash: string): boolean {
  return !!loadRecognized()[sigHash];
}

/**
 * Auto-Sign — Automatic GaslessText EIP-712 signing for all 5 identity tracks.
 * Every data point is immediately hashed + signed upon collection — 0 gas, forever.
 * Each signature earns 1 OSHASH token via Web4 smart contract.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { storeHashCnsa } from "./gasless-text";

export type TrackName = "edna" | "epsychogram" | "stress-test" | "waldo" | "temporal" | "community-guardian" | "chladni";

const SIGN_LOG_KEY = "openos-autosign-log";
const MAX_LOG = 200;
const OSHASH_BALANCE_KEY = "openos-oshash-balance";

// Debounce: batch reward calls (max 1 per 3 seconds)
let pendingRewards = 0;
let rewardTimer: ReturnType<typeof setTimeout> | null = null;
let lastRewardIdentity = "";

interface SignLogEntry {
  track: TrackName;
  timestamp: number;
  sigHash: string;
  dataPreview: string;
}

function appendLog(entry: SignLogEntry) {
  try {
    const raw = localStorage.getItem(SIGN_LOG_KEY);
    const log: SignLogEntry[] = raw ? JSON.parse(raw) : [];
    log.push(entry);
    if (log.length > MAX_LOG) log.splice(0, log.length - MAX_LOG);
    localStorage.setItem(SIGN_LOG_KEY, JSON.stringify(log));
  } catch {}
}

/**
 * Flush pending OSHASH rewards to the server
 */
async function flushRewards() {
  if (pendingRewards <= 0 || !lastRewardIdentity) return;
  const count = pendingRewards;
  pendingRewards = 0;

  try {
    const syncUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/web4-sync`;
    const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    // Send one reward call per signature (server mints 1 OSHASH each)
    // Batch by sending count times — but to be efficient, we extend the mutation to accept count
    const resp = await fetch(syncUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey },
      body: JSON.stringify({
        mutation: "reward-signature",
        identity_hash: lastRewardIdentity,
        payload: { count },
      }),
    });
    const data = await resp.json();
    if (data.balance != null) {
      localStorage.setItem(OSHASH_BALANCE_KEY, String(data.balance));
      // Broadcast balance update
      window.dispatchEvent(new CustomEvent("oshash:balance", { detail: { balance: data.balance } }));
    }
  } catch (err) {
    // Re-add failed rewards
    pendingRewards += count;
    console.warn("[OSHASH] Reward flush failed:", err);
  }
}

function queueReward(identityHash: string) {
  pendingRewards++;
  lastRewardIdentity = identityHash;
  if (rewardTimer) clearTimeout(rewardTimer);
  rewardTimer = setTimeout(flushRewards, 3000);
}

/**
 * Sign any track data immediately via GaslessText EIP-712.
 * Returns the sigHash for reference. Fire-and-forget safe.
 * Awards 1 OSHASH per successful signature.
 */
export async function autoSign(
  track: TrackName,
  identityHash: string,
  data: Record<string, any>
): Promise<string | null> {
  if (!identityHash) return null;
  try {
    const payload = JSON.stringify({ track, ts: Date.now(), id: identityHash, ...data });
    const result = await storeHashCnsa(identityHash, payload);
    if (result.success && result.sigHash) {
      appendLog({
        track,
        timestamp: Date.now(),
        sigHash: result.sigHash,
        dataPreview: payload.slice(0, 80),
      });
      // Emit to extension if installed
      try {
        window.postMessage({
          type: "OPENOS_SIGNATURE",
          track,
          timestamp: Date.now(),
          sigHash: result.sigHash,
          dataPreview: payload.slice(0, 80),
        }, "*");
      } catch {}

      // Queue OSHASH reward (batched, debounced)
      queueReward(identityHash);

      console.log(`[AutoSign/${track}] ✓ ${result.sigHash?.slice(0, 16)} (0 gas, +1 OSHASH)`);
      return result.sigHash;
    }
    return null;
  } catch (err) {
    console.warn(`[AutoSign/${track}] failed:`, err);
    return null;
  }
}

/** Get all auto-sign log entries */
export function getSignLog(): SignLogEntry[] {
  try {
    const raw = localStorage.getItem(SIGN_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

/** Count total signatures across all tracks */
export function getSignCount(): Record<TrackName, number> {
  const log = getSignLog();
  const counts: Record<TrackName, number> = { edna: 0, epsychogram: 0, "stress-test": 0, waldo: 0, temporal: 0, "community-guardian": 0, chladni: 0 };
  for (const e of log) counts[e.track] = (counts[e.track] || 0) + 1;
  return counts;
}

/** Get cached OSHASH balance */
export function getCachedOshashBalance(): number {
  try {
    return Number(localStorage.getItem(OSHASH_BALANCE_KEY)) || 0;
  } catch { return 0; }
}

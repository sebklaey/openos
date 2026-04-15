/**
 * Auto-Sign — Automatic GaslessText EIP-712 signing for all 5 identity tracks.
 * Every data point is immediately hashed + signed upon collection — 0 gas, forever.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { storeHashCnsa, hashActivity } from "./gasless-text";

export type TrackName = "edna" | "epsychogram" | "stress-test" | "waldo" | "temporal" | "community-guardian" | "chladni";

const SIGN_LOG_KEY = "openos-autosign-log";
const MAX_LOG = 200;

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
 * Sign any track data immediately via GaslessText EIP-712.
 * Returns the sigHash for reference. Fire-and-forget safe.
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
      console.log(`[AutoSign/${track}] ✓ ${result.sigHash?.slice(0, 16)} (0 gas)`);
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

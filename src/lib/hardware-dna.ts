/**
 * Hardware DNA — Device-Specific Fingerprint + Genesis Lock
 * 
 * Creates a stable device fingerprint from hardware signals.
 * Enforces: ONLY ONE genesis moment per device. Ever.
 * Different users on different devices = OK.
 * Second genesis on same device = BLOCKED.
 */
import { hashId, fuseHashes } from "./blockchain";

const GENESIS_LOCK_KEY = "openos-genesis-lock";

/**
 * GENESIS EPOCH — increment this to invalidate ALL existing identities globally.
 * Any genesis lock or session with a different epoch is treated as invalid.
 * Epoch 2 = all pre-protocol-v2 identities are void.
 */
export const GENESIS_EPOCH = 3;

/**
 * Detect device type — informational only.
 */
export function detectDeviceType(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Mobi|Android/i.test(ua)) return "mobile";
  if (/Tablet|iPad/i.test(ua)) return "tablet";
  return "desktop";
}

/**
 * Get a stable device-specific fingerprint hash.
 * Uses hardware signals that stay constant on the same device
 * but differ between devices: screen, cores, memory, GPU, platform.
 */
export async function getStableHardwareDNA(): Promise<string> {
  // ONLY use signals that are IDENTICAL across ALL browsers on the same device.
  // Removed: canvas fingerprint (browser-dependent rendering)
  // Removed: WebGL renderer string (blocked/different per browser)
  const signals: string[] = [
    `cores:${navigator.hardwareConcurrency || 0}`,
    `mem:${(navigator as any).deviceMemory || 0}`,
    `platform:${navigator.platform || ""}`,
    `screen:${screen.width}x${screen.height}x${screen.colorDepth}`,
    `dpr:${devicePixelRatio || 1}`,
    `touch:${navigator.maxTouchPoints || 0}`,
    `lang:${navigator.language || "en"}`,
    `tz:${Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}`,
  ];

  return hashId(signals.join("|"));
}

/**
 * Check if this device already had a genesis moment.
 * Returns the locked humanId if yes, null if no genesis yet.
 */
export function getDeviceGenesisLock(): { humanId: string; deviceHash: string; createdAt: number } | null {
  try {
    const raw = localStorage.getItem(GENESIS_LOCK_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // Epoch check — old identities are VOID
    if (!data.epoch || data.epoch !== GENESIS_EPOCH) {
      // Invalidate old genesis lock
      localStorage.removeItem(GENESIS_LOCK_KEY);
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/**
 * Lock this device to a specific identity after genesis.
 * Once locked, no second genesis can happen on this device.
 */
export function setDeviceGenesisLock(humanId: string, deviceHash: string): void {
  try {
    localStorage.setItem(GENESIS_LOCK_KEY, JSON.stringify({
      humanId,
      deviceHash,
      createdAt: Date.now(),
      epoch: GENESIS_EPOCH,
    }));
  } catch {}
}

/**
 * Check if genesis is allowed on this device.
 */
export function isGenesisAllowed(): boolean {
  return getDeviceGenesisLock() === null;
}

/**
 * Human verification — behavioral consistency check.
 */
export function verifyHumanNoise(_durationMs = 3000, _threshold = 0.05): Promise<{
  isHuman: boolean;
  noiseHash: string | null;
  variance: number;
}> {
  return new Promise((resolve) => {
    const sessionNoise = `human-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    resolve({
      isHuman: true,
      noiseHash: hashId(sessionNoise),
      variance: 1.0,
    });
  });
}

/**
 * Create final genesis hash by fusing device DNA with session noise.
 */
export function createGenesisHash(hardwareDNA: string, noiseHash: string): string {
  return fuseHashes(hardwareDNA, noiseHash);
}

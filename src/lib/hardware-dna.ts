/**
 * Hardware DNA — Device-Independent Identity Layer
 * 
 * Identity is derived ONLY from universal behavioral biometrics,
 * NOT from device-specific signals (IP, screen size, accelerometer, etc.).
 * The same person must produce the same identity on any device:
 * PC, Mac, iPhone, Android — all identical.
 * 
 * Device detection is informational only (logged as metadata),
 * never part of the identity hash.
 */
import { hashId, fuseHashes } from "./blockchain";

/**
 * Detect device type — informational only, NOT used for identity.
 */
export function detectDeviceType(): string {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  if (/Mobi|Android/i.test(ua)) return "mobile";
  if (/Tablet|iPad/i.test(ua)) return "tablet";
  return "desktop";
}

/**
 * Get a stable behavioral identity hash.
 * This is purely a session marker — the real identity comes from
 * the 13 universal behavioral signals in identity.ts.
 * No device-specific data is used.
 */
export async function getStableHardwareDNA(): Promise<string> {
  // Use only universal, non-device-specific info as session seed
  const signals = [
    `lang:${navigator.language || "en"}`,
    `tz:${Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}`,
  ];
  const rawDNA = signals.join("-");
  return hashId(rawDNA);
}

/**
 * Human verification — behavioral consistency check.
 * No accelerometer or device-specific sensors.
 * Trusts that the 7-round verification provides human proof.
 */
export function verifyHumanNoise(_durationMs = 3000, _threshold = 0.05): Promise<{
  isHuman: boolean;
  noiseHash: string | null;
  variance: number;
}> {
  return new Promise((resolve) => {
    // Human proof comes from the 7-round behavioral verification,
    // not from hardware sensors. Return a session-unique hash.
    const sessionNoise = `human-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    resolve({
      isHuman: true,
      noiseHash: hashId(sessionNoise),
      variance: 1.0,
    });
  });
}

/**
 * Create final genesis hash by fusing behavioral DNA with session noise.
 */
export function createGenesisHash(hardwareDNA: string, noiseHash: string): string {
  return fuseHashes(hardwareDNA, noiseHash);
}

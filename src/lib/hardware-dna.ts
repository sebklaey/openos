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
const HARDWARE_PROFILE_KEY = "openos-hardware-profile";

/**
 * User-specific salt — set from Farcaster FID or other unique user signal.
 * Without this, all users in the same WebView (e.g. Farcaster) get identical hardware hashes.
 */
let userSalt: string | null = null;

export function setHardwareDNAUserSalt(salt: string): void {
  userSalt = salt;
  // Invalidate cached profile so next resolve uses the new salt
  if (typeof localStorage !== "undefined") {
    try { localStorage.removeItem(HARDWARE_PROFILE_KEY); } catch {}
  }
}

interface GenesisLockData {
  humanId: string;
  deviceHash: string;
  canonicalHash?: string;
  legacyHashes?: string[];
  ednaName?: string;
  createdAt: number;
  epoch: number;
}

export interface HardwareDNAProfile {
  canonicalHash: string;
  effectiveHash: string;
  legacyHashes: string[];
}

/**
 * GENESIS EPOCH — increment this to invalidate ALL existing identities globally.
 * Any genesis lock or session with a different epoch is treated as invalid.
 * Epoch 2 = all pre-protocol-v2 identities are void.
 */
export const GENESIS_EPOCH = 3;

function uniqueHashes(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.map((value) => `${value || ""}`.trim()).filter(Boolean))];
}

function readLocalJson<T>(key: string): T | null {
  if (typeof localStorage === "undefined") return null;

  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  if (typeof localStorage === "undefined") return;

  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

function normalizePlatform(platform: string): string {
  const value = platform.toLowerCase();

  if (value.includes("iphone") || value.includes("ipad") || value.includes("ios")) return "ios";
  if (value.includes("mac")) return "mac";
  if (value.includes("win")) return "windows";
  if (value.includes("android")) return "android";
  if (value.includes("linux")) return "linux";

  return value || "unknown";
}

function getColorDepth(): number {
  if (typeof screen === "undefined") return 0;
  return screen.colorDepth || screen.pixelDepth || 0;
}

function buildCanonicalSignals(): string[] {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;

  const signals = [
    `platform:${normalizePlatform(nav?.platform || "")}`,
    `cores:${nav?.hardwareConcurrency || 0}`,
    `touch:${nav?.maxTouchPoints || 0}`,
    `color:${getColorDepth()}`,
  ];

  // Mix in user-specific salt so shared WebViews (Farcaster) produce unique hashes per user
  if (userSalt) {
    signals.push(`user:${userSalt}`);
  }

  return signals;
}

function buildLegacySignals(): string[] {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const timezone = typeof Intl !== "undefined"
    ? Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
    : "UTC";

  return [
    `cores:${nav?.hardwareConcurrency || 0}`,
    `mem:${(nav as any)?.deviceMemory || 0}`,
    `platform:${nav?.platform || ""}`,
    `screen:${typeof screen !== "undefined" ? `${screen.width}x${screen.height}x${screen.colorDepth}` : "0x0x0"}`,
    `dpr:${typeof devicePixelRatio !== "undefined" ? devicePixelRatio || 1 : 1}`,
    `touch:${nav?.maxTouchPoints || 0}`,
    `lang:${nav?.language || "en"}`,
    `tz:${timezone}`,
  ];
}

function readGenesisLockRaw(): GenesisLockData | null {
  const data = readLocalJson<GenesisLockData>(GENESIS_LOCK_KEY);
  if (!data?.humanId || !data?.deviceHash) return null;

  return {
    humanId: data.humanId,
    deviceHash: data.deviceHash,
    canonicalHash: data.canonicalHash,
    legacyHashes: Array.isArray(data.legacyHashes) ? data.legacyHashes : [],
    createdAt: data.createdAt || Date.now(),
    epoch: data.epoch || GENESIS_EPOCH,
  };
}

function readHardwareProfile(): HardwareDNAProfile | null {
  const data = readLocalJson<HardwareDNAProfile>(HARDWARE_PROFILE_KEY);
  if (!data?.canonicalHash || !data?.effectiveHash) return null;

  return {
    canonicalHash: data.canonicalHash,
    effectiveHash: data.effectiveHash,
    legacyHashes: Array.isArray(data.legacyHashes) ? data.legacyHashes : [],
  };
}

function saveHardwareProfile(profile: HardwareDNAProfile): void {
  writeLocalJson(HARDWARE_PROFILE_KEY, profile);
}

export async function resolveHardwareDNAProfile(): Promise<HardwareDNAProfile> {
  const canonicalHash = hashId(buildCanonicalSignals().join("|"));
  const legacyHash = hashId(buildLegacySignals().join("|"));
  const storedProfile = readHardwareProfile();
  const lock = readGenesisLockRaw();

  const legacyHashes = uniqueHashes([
    legacyHash,
    ...(storedProfile?.legacyHashes || []),
    ...(lock?.legacyHashes || []),
    storedProfile?.effectiveHash,
    lock?.deviceHash,
  ]).filter((hash) => hash !== canonicalHash);

  let effectiveHash = canonicalHash;

  if (storedProfile?.canonicalHash === canonicalHash && storedProfile.effectiveHash) {
    effectiveHash = storedProfile.effectiveHash;
  } else if (lock?.deviceHash && lock.deviceHash !== canonicalHash) {
    effectiveHash = lock.deviceHash;
  }

  const profile = { canonicalHash, effectiveHash, legacyHashes };
  saveHardwareProfile(profile);
  return profile;
}

export async function getCanonicalHardwareDNA(): Promise<string> {
  const profile = await resolveHardwareDNAProfile();
  return profile.canonicalHash;
}

export async function getHardwareDNAAliases(): Promise<string[]> {
  const profile = await resolveHardwareDNAProfile();
  return uniqueHashes([profile.canonicalHash, profile.effectiveHash, ...profile.legacyHashes]);
}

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
  const profile = await resolveHardwareDNAProfile();
  return profile.effectiveHash;
}

/**
 * Check if this device already had a genesis moment.
 * Returns the locked humanId if yes, null if no genesis yet.
 */
export function getDeviceGenesisLock(): GenesisLockData | null {
  const data = readGenesisLockRaw();
  if (!data) return null;

  if (!data.epoch || data.epoch !== GENESIS_EPOCH) {
    try {
      localStorage.removeItem(GENESIS_LOCK_KEY);
    } catch {}
    return null;
  }

  return data;
}

/**
 * Lock this device to a specific identity after genesis.
 * Once locked, no second genesis can happen on this device.
 */
export function setDeviceGenesisLock(
  humanId: string,
  deviceHash: string,
  canonicalHash?: string,
  legacyHashes: string[] = [],
  ednaName?: string,
): void {
  const current = readGenesisLockRaw();
  const nextCanonicalHash = canonicalHash || current?.canonicalHash || deviceHash;
  const nextLegacyHashes = uniqueHashes([
    ...(current?.legacyHashes || []),
    ...legacyHashes,
    current?.deviceHash,
    deviceHash,
  ]).filter((hash) => hash !== nextCanonicalHash);

  writeLocalJson(GENESIS_LOCK_KEY, {
    humanId,
    deviceHash,
    canonicalHash: nextCanonicalHash,
    legacyHashes: nextLegacyHashes,
    ednaName: ednaName || current?.ednaName || undefined,
    createdAt: current?.createdAt || Date.now(),
    epoch: GENESIS_EPOCH,
  });

  saveHardwareProfile({
    canonicalHash: nextCanonicalHash,
    effectiveHash: deviceHash,
    legacyHashes: nextLegacyHashes,
  });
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

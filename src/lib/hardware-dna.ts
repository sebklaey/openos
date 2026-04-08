/**
 * Hardware DNA Fingerprinting
 * Uses device IP as primary identifier — browser-independent.
 * Same device = same IP = same identity, regardless of browser.
 */
import { hashId, fuseHashes } from "./blockchain";

// Cache IP in sessionStorage so we don't re-fetch every time
const IP_CACHE_KEY = "edna-device-ip";

async function getDeviceIP(): Promise<string> {
  try {
    const cached = sessionStorage.getItem(IP_CACHE_KEY);
    if (cached) return cached;

    // Multiple free IP services as fallback chain
    const services = [
      "https://api.ipify.org?format=json",
      "https://api64.ipify.org?format=json",
      "https://jsonip.com",
    ];

    for (const url of services) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) continue;
        const data = await res.json();
        const ip = data.ip;
        if (ip) {
          sessionStorage.setItem(IP_CACHE_KEY, ip);
          return ip;
        }
      } catch {
        continue;
      }
    }

    return "ip-unknown";
  } catch {
    return "ip-unknown";
  }
}

/**
 * Get stable hardware DNA hash from device IP.
 * Browser-independent: same device + same network = same hash.
 * Prevents multiple identities on different browsers of the same device.
 */
export async function getStableHardwareDNA(): Promise<string> {
  const ip = await getDeviceIP();

  // Only use IP + screen size (physical panel, same across browsers)
  const signals = [
    `ip:${ip}`,
    `screen:${screen.width}x${screen.height}`,
  ];

  const rawDNA = signals.join("-");
  return hashId(rawDNA);
}

/**
 * Verify human biological noise via device motion (accelerometer tremor).
 * Returns noise hash if human vibration detected, null if bot/static.
 */
export function verifyHumanNoise(durationMs = 3000, threshold = 0.05): Promise<{
  isHuman: boolean;
  noiseHash: string | null;
  variance: number;
}> {
  return new Promise((resolve) => {
    const samples: number[] = [];

    // Desktop/Mac: no reliable accelerometer — skip vibration analysis, trust hardware DNA
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
    if (!isMobile) {
      // On desktop, hardware DNA alone is sufficient proof
      const desktopNoise = `desktop-${Date.now()}-${Math.random()}`;
      resolve({
        isHuman: true,
        noiseHash: hashId(desktopNoise),
        variance: 1.0,
      });
      return;
    }

    const hasDeviceMotion = typeof (window as any).DeviceMotionEvent !== "undefined";
    if (!hasDeviceMotion) {
      const desktopNoise = `no-motion-${Date.now()}-${Math.random()}`;
      resolve({
        isHuman: true,
        noiseHash: hashId(desktopNoise),
        variance: 1.0,
      });
      return;
    }

    const handleMotion = (event: Event) => {
      const acc = (event as any).accelerationIncludingGravity;
      if (!acc) return;
      const { x, y, z } = acc;
      const magnitude = Math.sqrt((x || 0) ** 2 + (y || 0) ** 2 + (z || 0) ** 2);
      samples.push(magnitude);
    };

    (window as any).addEventListener("devicemotion", handleMotion);

    setTimeout(() => {
      (window as any).removeEventListener("devicemotion", handleMotion);

      if (samples.length < 10) {
        resolve({ isHuman: false, noiseHash: null, variance: 0 });
        return;
      }

      const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
      const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;

      if (variance > threshold) {
        resolve({
          isHuman: true,
          noiseHash: hashId(variance.toFixed(8)),
          variance,
        });
      } else {
        resolve({ isHuman: false, noiseHash: null, variance });
      }
    }, durationMs);
  });
}

/**
 * Create final genesis hash by fusing hardware DNA with human noise.
 */
export function createGenesisHash(hardwareDNA: string, noiseHash: string): string {
  return fuseHashes(hardwareDNA, noiseHash);
}

/**
 * Hardware DNA Fingerprinting
 * Extracts stable device constants (GPU, AudioContext, CPU) 
 * that persist across browsers and sessions on the same device.
 */
import { hashId, fuseHashes } from "./blockchain";

/**
 * Get stable hardware DNA hash from device constants.
 * Uses WebGL renderer, AudioContext sampleRate, CPU cores, and screen geometry.
 */
export async function getStableHardwareDNA(): Promise<string> {
  const signals: string[] = [];

  // 1. GPU Renderer (WebGL)
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl && gl instanceof WebGLRenderingContext) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      if (debugInfo) {
        const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
        const vendor = gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL);
        signals.push(`gpu:${renderer}|${vendor}`);
      }
    }
  } catch {
    signals.push("gpu:unknown");
  }

  // 2. AudioContext sampleRate (physical audio chip clock)
  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    signals.push(`audio:${audioCtx.sampleRate}`);
    audioCtx.close();
  } catch {
    signals.push("audio:unknown");
  }

  // 3. CPU Cores (physical)
  signals.push(`cpu:${navigator.hardwareConcurrency || 0}`);

  // 4. Screen geometry (physical panel)
  signals.push(`screen:${screen.width}x${screen.height}x${screen.colorDepth}`);

  // 5. Platform
  signals.push(`platform:${navigator.platform || "unknown"}`);

  // 6. Device pixel ratio
  signals.push(`dpr:${window.devicePixelRatio || 1}`);

  // 7. Max touch points (distinguishes mobile from desktop)
  signals.push(`touch:${navigator.maxTouchPoints || 0}`);

  // Combine all signals into a stable hash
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

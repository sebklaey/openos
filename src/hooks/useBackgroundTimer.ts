/**
 * useBackgroundTimer — Web Worker-backed interval that survives background/minimize
 * 
 * Browsers throttle main-thread setInterval to ~1s when backgrounded.
 * This hook uses a Web Worker for precise timing even when the PWA is minimized.
 * Falls back to regular setInterval if Web Workers are unavailable.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useCallback } from "react";

let sharedWorker: Worker | null = null;
let listenerCount = 0;
const callbacks = new Map<string, () => void>();

function getWorker(): Worker | null {
  if (sharedWorker) return sharedWorker;
  try {
    sharedWorker = new Worker("/background-worker.js");
    sharedWorker.onmessage = (e) => {
      if (e.data.type === "tick") {
        const cb = callbacks.get(e.data.id);
        if (cb) cb();
      }
    };
    return sharedWorker;
  } catch {
    console.warn("[BackgroundTimer] Web Worker not available, using fallback");
    return null;
  }
}

/**
 * Start a background-safe interval. Returns a cleanup function.
 * The callback runs on the main thread but is TIMED by the worker,
 * so it won't be throttled when the app is minimized.
 */
export function useBackgroundInterval(
  callback: () => void,
  intervalMs: number,
  enabled: boolean = true,
  id?: string,
) {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  const timerId = useRef(id || `bg-${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!enabled) return;

    const tid = timerId.current;
    const worker = getWorker();

    if (worker) {
      // Worker-backed: precise timing even in background
      callbacks.set(tid, () => callbackRef.current());
      listenerCount++;
      worker.postMessage({ type: "start", id: tid, interval: intervalMs });

      return () => {
        callbacks.delete(tid);
        listenerCount--;
        worker.postMessage({ type: "stop", id: tid });
        if (listenerCount <= 0 && sharedWorker) {
          sharedWorker.postMessage({ type: "stop-all" });
          sharedWorker.terminate();
          sharedWorker = null;
          listenerCount = 0;
        }
      };
    } else {
      // Fallback: regular setInterval (will be throttled in background)
      const iv = setInterval(() => callbackRef.current(), intervalMs);
      return () => clearInterval(iv);
    }
  }, [intervalMs, enabled]);
}

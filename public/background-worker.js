/**
 * Background Worker — Keeps signing loops alive when app is minimized
 * 
 * Browsers throttle main-thread setInterval to 1s+ when the tab/PWA
 * is in the background. Web Worker timers are NOT throttled.
 * This worker sends tick messages at precise intervals so the main
 * thread can execute signing work even when backgrounded.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

const timers = new Map();

self.onmessage = (e) => {
  const { type, id, interval } = e.data;

  if (type === "start") {
    // Clear any existing timer with this id
    if (timers.has(id)) clearInterval(timers.get(id));
    // Start precise interval
    const iv = setInterval(() => {
      self.postMessage({ type: "tick", id, timestamp: Date.now() });
    }, interval);
    timers.set(id, iv);
  }

  if (type === "stop") {
    if (timers.has(id)) {
      clearInterval(timers.get(id));
      timers.delete(id);
    }
  }

  if (type === "stop-all") {
    for (const [, iv] of timers) clearInterval(iv);
    timers.clear();
  }
};

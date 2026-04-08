/**
 * Mining Worker — runs a reliable 1s interval that browsers cannot throttle.
 * Communicates via postMessage with the main thread.
 */

let interval: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e: MessageEvent) => {
  if (e.data === "start") {
    if (interval) clearInterval(interval);
    interval = setInterval(() => {
      self.postMessage("tick");
    }, 1000);
  } else if (e.data === "stop") {
    if (interval) {
      clearInterval(interval);
      interval = null;
    }
  }
};

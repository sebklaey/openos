const SESSION_FLOWER_COUNT_KEY = "openos-chladni-session-flower-count";

export function getSessionChladniFlowerCount(): number {
  if (typeof sessionStorage === "undefined") return 0;

  const raw = sessionStorage.getItem(SESSION_FLOWER_COUNT_KEY);
  const value = raw ? Number.parseInt(raw, 10) : 0;
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function setSessionChladniFlowerCount(count: number) {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(SESSION_FLOWER_COUNT_KEY, String(Math.max(0, Math.floor(count))));
}

export function clearSessionChladniFlowerCount() {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.removeItem(SESSION_FLOWER_COUNT_KEY);
}
export const WEB4_CHANGE_EVENT = "web4:change";

const WEB4_CHANGE_STORAGE_KEY = "web4:last-change";
const WEB4_CHANGE_CHANNEL = "web4-sync";

export interface Web4ChangeDetail {
  source: string;
  entity?: string;
  identity?: string;
  timestamp: number;
}

function getBroadcastChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;

  const globalScope = globalThis as typeof globalThis & {
    __web4ChangeChannel?: BroadcastChannel;
  };

  if (!globalScope.__web4ChangeChannel) {
    globalScope.__web4ChangeChannel = new BroadcastChannel(WEB4_CHANGE_CHANNEL);
  }

  return globalScope.__web4ChangeChannel;
}

export function emitWeb4Change(detail: Omit<Web4ChangeDetail, "timestamp">) {
  if (typeof window === "undefined") return;

  const payload: Web4ChangeDetail = {
    ...detail,
    timestamp: Date.now(),
  };

  window.dispatchEvent(new CustomEvent<Web4ChangeDetail>(WEB4_CHANGE_EVENT, { detail: payload }));

  try {
    localStorage.setItem(WEB4_CHANGE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage sync failures
  }

  try {
    getBroadcastChannel()?.postMessage(payload);
  } catch {
    // ignore broadcast sync failures
  }
}

export function subscribeToWeb4Changes(listener: (detail: Web4ChangeDetail) => void) {
  if (typeof window === "undefined") return () => undefined;

  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<Web4ChangeDetail>).detail;
    listener(detail || { source: "unknown", timestamp: Date.now() });
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== WEB4_CHANGE_STORAGE_KEY || !event.newValue) return;

    try {
      listener(JSON.parse(event.newValue) as Web4ChangeDetail);
    } catch {
      // ignore malformed storage payloads
    }
  };

  const channel = getBroadcastChannel();
  const onChannel = (event: MessageEvent<Web4ChangeDetail>) => {
    if (event.data) listener(event.data);
  };

  window.addEventListener(WEB4_CHANGE_EVENT, onCustom as EventListener);
  window.addEventListener("storage", onStorage);
  channel?.addEventListener("message", onChannel);

  return () => {
    window.removeEventListener(WEB4_CHANGE_EVENT, onCustom as EventListener);
    window.removeEventListener("storage", onStorage);
    channel?.removeEventListener("message", onChannel);
  };
}
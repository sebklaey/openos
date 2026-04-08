export type HashLedgerSyncReason = "mint" | "transfer";

export interface HashLedgerSyncDetail {
  addresses: string[];
  reason: HashLedgerSyncReason;
  txHash?: string;
  timestamp: number;
}

const HASH_LEDGER_SYNC_EVENT = "openos:hash-ledger-sync";
const HASH_LEDGER_SYNC_STORAGE_KEY = "openos_hash_ledger_sync";

function normalizeAddresses(addresses: string[]): string[] {
  return Array.from(
    new Set(
      addresses
        .map((address) => address?.trim().toLowerCase())
        .filter((address): address is string => Boolean(address))
    )
  );
}

export function notifyHashLedgerSync({
  addresses,
  reason,
  txHash,
}: Omit<HashLedgerSyncDetail, "timestamp">) {
  if (typeof window === "undefined") return;

  const detail: HashLedgerSyncDetail = {
    addresses: normalizeAddresses(addresses),
    reason,
    txHash,
    timestamp: Date.now(),
  };

  window.dispatchEvent(new CustomEvent<HashLedgerSyncDetail>(HASH_LEDGER_SYNC_EVENT, { detail }));

  try {
    localStorage.setItem(HASH_LEDGER_SYNC_STORAGE_KEY, JSON.stringify(detail));
  } catch {}
}

export function subscribeHashLedgerUpdates(
  listener: (detail: HashLedgerSyncDetail) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const emit = (detail: HashLedgerSyncDetail) => {
    listener({
      ...detail,
      addresses: normalizeAddresses(detail.addresses),
    });
  };

  const onCustomEvent = (event: Event) => {
    const detail = (event as CustomEvent<HashLedgerSyncDetail>).detail;
    if (!detail) return;
    emit(detail);
  };

  const onStorage = (event: StorageEvent) => {
    if (event.key !== HASH_LEDGER_SYNC_STORAGE_KEY || !event.newValue) return;

    try {
      emit(JSON.parse(event.newValue) as HashLedgerSyncDetail);
    } catch {}
  };

  window.addEventListener(HASH_LEDGER_SYNC_EVENT, onCustomEvent as EventListener);
  window.addEventListener("storage", onStorage);

  return () => {
    window.removeEventListener(HASH_LEDGER_SYNC_EVENT, onCustomEvent as EventListener);
    window.removeEventListener("storage", onStorage);
  };
}
/**
 * Flower Values — Tracks OSHASH amounts sent per signed Chladni flower.
 * 
 * Each chladni signature in the user's chain can receive an OSHASH transfer
 * to the Flower Vault address (0x86BB...eb3c). All transfers are aggregated
 * into a "Value of my Chain Flowers" total.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

export const FLOWER_VAULT_ADDRESS = "0x86BB8fb4802cDCfAcD200fFBE654676C1d1deb3c";
const STORAGE_KEY = "openos-flower-values";
const SCORE_KEY = "openos-flower-score";
const RECOGNIZED_KEY = "openos-flower-recognized";

export interface FlowerValueEntry {
  sigHash: string;        // chladni signature this value belongs to
  amount: number;         // OSHASH amount sent
  txHash: string;         // base tx hash
  timestamp: number;
  fromAddress: string;
}

interface FlowerValueMap {
  [sigHash: string]: FlowerValueEntry[];
}

function load(): FlowerValueMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function save(map: FlowerValueMap) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(map)); } catch {}
}

/** Record an OSHASH transfer made to give value to a specific flower */
export function recordFlowerValue(entry: FlowerValueEntry): void {
  const map = load();
  if (!map[entry.sigHash]) map[entry.sigHash] = [];
  map[entry.sigHash].push(entry);
  save(map);
  window.dispatchEvent(new CustomEvent("flower-values:updated"));
}

/** Total OSHASH value sent for a single flower */
export function getFlowerValue(sigHash: string): number {
  const map = load();
  return (map[sigHash] || []).reduce((sum, e) => sum + e.amount, 0);
}

/** All entries for a flower */
export function getFlowerEntries(sigHash: string): FlowerValueEntry[] {
  return load()[sigHash] || [];
}

/** Aggregate stats across all flowers */
export function getTotalChainFlowerValue(): {
  total: number;
  flowerCount: number;
  txCount: number;
} {
  const map = load();
  let total = 0, txCount = 0;
  const flowerCount = Object.keys(map).length;
  for (const sig in map) {
    for (const e of map[sig]) { total += e.amount; txCount++; }
  }
  return { total, flowerCount, txCount };
}

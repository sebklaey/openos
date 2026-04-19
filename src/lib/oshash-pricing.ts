/**
 * OSHASH Live Market Pricing — fetches the current OSHASH/USD price from DexScreener.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { OSHASH_TOKEN } from "./oshash-transfer";

const DEXSCREENER_URL = `https://api.dexscreener.com/latest/dex/tokens/${OSHASH_TOKEN}`;
const CACHE_TTL_MS = 60_000;

let cache: { price: number; ts: number } | null = null;
let inflight: Promise<number> | null = null;

export interface OshashQuote {
  /** USD price of 1 OSHASH */
  priceUsd: number;
  /** OSHASH amount needed for a given USD price (rounded up to 4 decimals) */
  oshashFor: (usd: number) => number;
  /** Source label for UI */
  source: string;
  /** When the quote was fetched */
  fetchedAt: number;
}

export async function getOshashPriceUsd(force = false): Promise<number> {
  if (!force && cache && Date.now() - cache.ts < CACHE_TTL_MS) return cache.price;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(DEXSCREENER_URL);
      if (!res.ok) throw new Error(`DexScreener ${res.status}`);
      const data = await res.json();
      const pairs: any[] = data?.pairs || [];
      // Pick the highest-liquidity pair on Base
      const best = pairs
        .filter((p) => p.chainId === "base" && p.priceUsd)
        .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
      const price = parseFloat(best?.priceUsd || "0");
      if (!price || !isFinite(price)) throw new Error("No price found");
      cache = { price, ts: Date.now() };
      return price;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export async function getOshashQuote(): Promise<OshashQuote> {
  const priceUsd = await getOshashPriceUsd();
  return {
    priceUsd,
    oshashFor: (usd: number) => Math.ceil((usd / priceUsd) * 10000) / 10000,
    source: "DexScreener · Base",
    fetchedAt: cache?.ts || Date.now(),
  };
}

/**
 * HASH Chain — All transactions of the system wallet on Base blockchain.
 * 
 * The HASH Chain is simply every on-chain transaction made by the system wallet.
 * Fetched live from Basescan API — no local storage needed.
 * Every user sees the same chain in real-time.
 */

import { SYSTEM_WALLET_ADDRESS } from "./blockchain";

// ── Types ──

export type HashChainTxType =
  | "genesis"
  | "mint"
  | "transfer"
  | "anchor"
  | "device-link"
  | "post"
  | "username-claim"
  | "contract-call"
  | "unknown";

export interface HashChainBlock {
  index: number;
  timestamp: number;
  txHash: string;
  type: HashChainTxType;
  from: string;
  to: string;
  data: string;
  blockNumber: number;
  gasUsed: string;
  status: "success" | "failed";
}

// ── Basescan API ──

const BASESCAN_API = "https://api.basescan.org/api";

// Known contract addresses for type classification
const KNOWN_CONTRACTS: Record<string, HashChainTxType> = {
  "0xd915c931c9d579e8c0ae45d1dfe8ba4af5a7df86": "anchor",       // Registry
  "0xa539c11c243fcdf3e80c520f0580936de1e4aae9": "transfer",     // Forwarder
  "0x71c417562a5a73d52a2aee": "mint",                            // Mining contract
};

// Method signature prefixes for type detection
const METHOD_SIGS: Record<string, HashChainTxType> = {
  "0x": "transfer",                                               // Plain ETH transfer
  "0xa9059cbb": "transfer",                                       // ERC20 transfer
  "0x40c10f19": "mint",                                           // mint(address,uint256)
  "0x": "unknown",
};

function classifyTransaction(tx: any): HashChainTxType {
  const to = (tx.to || "").toLowerCase();
  
  // Check known contracts
  for (const [addr, type] of Object.entries(KNOWN_CONTRACTS)) {
    if (to === addr.toLowerCase()) return type;
  }
  
  // Check method signatures
  const input = tx.input || "";
  if (input === "0x" || input === "" || input === "0x0") return "transfer";
  
  const sig = input.slice(0, 10).toLowerCase();
  if (sig === "0xa9059cbb") return "transfer";
  if (sig === "0x40c10f19") return "mint";
  
  return "contract-call";
}

// ── Cache (in-memory, shared across all calls) ──

let _cachedBlocks: HashChainBlock[] | null = null;
let _lastFetchTime = 0;
const CACHE_DURATION = 10000; // 10s cache

// ── Public API ──

/**
 * Fetch all system wallet transactions from Base blockchain.
 * Results are cached for 10 seconds to avoid hammering the API.
 */
export async function getChain(): Promise<HashChainBlock[]> {
  const now = Date.now();
  if (_cachedBlocks && now - _lastFetchTime < CACHE_DURATION) {
    return _cachedBlocks;
  }

  try {
    const url = `${BASESCAN_API}?module=account&action=txlist&address=${SYSTEM_WALLET_ADDRESS}&startblock=0&endblock=99999999&sort=asc`;
    const res = await fetch(url);
    const json = await res.json();

    if (json.status !== "1" || !Array.isArray(json.result)) {
      console.warn("[HASH Chain] Basescan response:", json.message || "no data");
      return _cachedBlocks || [];
    }

    const blocks: HashChainBlock[] = json.result.map((tx: any, i: number) => ({
      index: i,
      timestamp: parseInt(tx.timeStamp) * 1000,
      txHash: tx.hash,
      type: classifyTransaction(tx),
      from: tx.from,
      to: tx.to || "Contract Creation",
      data: tx.input === "0x" ? "ETH Transfer" : `Method: ${tx.functionName || tx.input?.slice(0, 10) || "unknown"}`,
      blockNumber: parseInt(tx.blockNumber),
      gasUsed: tx.gasUsed || "0",
      status: tx.txreceipt_status === "1" ? "success" : "failed",
    }));

    _cachedBlocks = blocks;
    _lastFetchTime = now;
    console.log(`[HASH Chain] Loaded ${blocks.length} transactions from Base blockchain`);
    return blocks;
  } catch (err) {
    console.error("[HASH Chain] Failed to fetch:", err);
    return _cachedBlocks || [];
  }
}

/**
 * Get chain statistics.
 */
export async function getChainStats() {
  const chain = await getChain();
  const txTypes: Record<string, number> = {};

  for (const block of chain) {
    txTypes[block.type] = (txTypes[block.type] || 0) + 1;
  }

  return {
    totalBlocks: chain.length,
    headHash: chain.length > 0 ? chain[chain.length - 1].txHash : "0x0",
    genesisHash: chain.length > 0 ? chain[0].txHash : "0x0",
    txTypes,
    firstBlock: chain.length > 0 ? chain[0].timestamp : 0,
    lastBlock: chain.length > 0 ? chain[chain.length - 1].timestamp : 0,
  };
}

/**
 * Record a new transaction — now just invalidates cache so next getChain() fetches fresh data.
 */
export async function recordTransaction(
  txHash: string,
  type: HashChainTxType,
  from: string,
  to: string,
  data: string
): Promise<HashChainBlock> {
  // Invalidate cache so the new tx shows up on next fetch
  _cachedBlocks = null;
  _lastFetchTime = 0;
  
  console.log(`[HASH Chain] Transaction recorded: ${txHash.slice(0, 18)}… (${type})`);
  
  // Return a temporary block until the chain refreshes
  return {
    index: -1,
    timestamp: Date.now(),
    txHash,
    type,
    from,
    to,
    data,
    blockNumber: 0,
    gasUsed: "0",
    status: "success",
  };
}

/**
 * Force refresh the chain data.
 */
export function invalidateCache() {
  _cachedBlocks = null;
  _lastFetchTime = 0;
}

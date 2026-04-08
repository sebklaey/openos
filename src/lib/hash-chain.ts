/**
 * HASH Chain — Cryptographic chain of all system wallet transactions.
 * 
 * Every transaction the system wallet makes is recorded as a block.
 * Each block's hash includes the previous block's hash, creating an
 * immutable linked chain — the HASH Chain.
 * 
 * Block structure:
 *   index:         Sequential block number
 *   timestamp:     Unix timestamp (ms)
 *   txHash:        On-chain transaction hash (Base)
 *   type:          Transaction type (mint, transfer, anchor, link, post, username-claim)
 *   from:          Sender address or identifier
 *   to:            Recipient address or identifier
 *   data:          Additional data (amount, edna, content hash, etc.)
 *   prevHash:      Hash of the previous block
 *   hash:          SHA-256 hash of this block (includes prevHash)
 * 
 * The genesis block (index 0) has prevHash = "0x0".
 */
import { ethers } from "ethers";

// ── Types ──

export type HashChainTxType = 
  | "genesis"
  | "mint"
  | "transfer"
  | "anchor"
  | "device-link"
  | "post"
  | "username-claim";

export interface HashChainBlock {
  index: number;
  timestamp: number;
  txHash: string;
  type: HashChainTxType;
  from: string;
  to: string;
  data: string;
  prevHash: string;
  hash: string;
}

// ── Storage ──

const CHAIN_KEY = "hash-chain-blocks";
const CHAIN_HEAD_KEY = "hash-chain-head";

function loadChain(): HashChainBlock[] {
  try {
    const raw = localStorage.getItem(CHAIN_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveChain(chain: HashChainBlock[]) {
  localStorage.setItem(CHAIN_KEY, JSON.stringify(chain));
  if (chain.length > 0) {
    localStorage.setItem(CHAIN_HEAD_KEY, chain[chain.length - 1].hash);
  }
}

// ── Hashing ──

/** Compute SHA-256 hash of a block's contents (deterministic) */
async function computeBlockHash(block: Omit<HashChainBlock, "hash">): Promise<string> {
  const payload = [
    block.index.toString(),
    block.timestamp.toString(),
    block.txHash,
    block.type,
    block.from,
    block.to,
    block.data,
    block.prevHash,
  ].join("|");

  const encoded = new TextEncoder().encode(payload);
  const buf = await crypto.subtle.digest("SHA-256", encoded);
  return "0x" + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

// ── Genesis ──

/** Get or create the genesis block */
async function ensureGenesis(): Promise<HashChainBlock[]> {
  const chain = loadChain();
  if (chain.length > 0) return chain;

  const genesisBlock: Omit<HashChainBlock, "hash"> = {
    index: 0,
    timestamp: Date.now(),
    txHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
    type: "genesis",
    from: "HASH-CHAIN",
    to: "HASH-CHAIN",
    data: "Genesis Block — HASH Chain initialized",
    prevHash: "0x0000000000000000000000000000000000000000000000000000000000000000",
  };

  const hash = await computeBlockHash(genesisBlock);
  const block: HashChainBlock = { ...genesisBlock, hash };
  const newChain = [block];
  saveChain(newChain);
  console.log("[HASH Chain] Genesis block created:", hash);
  return newChain;
}

// ── Public API ──

/**
 * Record a new transaction in the HASH Chain.
 * Returns the new block with its cryptographic hash.
 */
export async function recordTransaction(
  txHash: string,
  type: HashChainTxType,
  from: string,
  to: string,
  data: string
): Promise<HashChainBlock> {
  const chain = await ensureGenesis();
  const prevBlock = chain[chain.length - 1];

  const newBlock: Omit<HashChainBlock, "hash"> = {
    index: prevBlock.index + 1,
    timestamp: Date.now(),
    txHash,
    type,
    from,
    to,
    data,
    prevHash: prevBlock.hash,
  };

  const hash = await computeBlockHash(newBlock);
  const block: HashChainBlock = { ...newBlock, hash };

  chain.push(block);
  saveChain(chain);

  console.log(`[HASH Chain] Block #${block.index} recorded: ${hash.slice(0, 18)}… ← prev: ${prevBlock.hash.slice(0, 18)}…`);
  return block;
}

/**
 * Get the full HASH Chain.
 */
export async function getChain(): Promise<HashChainBlock[]> {
  return await ensureGenesis();
}

/**
 * Get the latest block (chain head).
 */
export async function getChainHead(): Promise<HashChainBlock> {
  const chain = await ensureGenesis();
  return chain[chain.length - 1];
}

/**
 * Get chain length (total blocks).
 */
export async function getChainLength(): Promise<number> {
  const chain = await ensureGenesis();
  return chain.length;
}

/**
 * Verify the integrity of the entire chain.
 * Returns true if all hashes are valid and correctly linked.
 */
export async function verifyChain(): Promise<{
  valid: boolean;
  length: number;
  brokenAt?: number;
  error?: string;
}> {
  const chain = await ensureGenesis();

  for (let i = 0; i < chain.length; i++) {
    const block = chain[i];

    // Verify hash
    const { hash, ...blockData } = block;
    const computed = await computeBlockHash(blockData);
    if (computed !== hash) {
      return {
        valid: false,
        length: chain.length,
        brokenAt: i,
        error: `Block #${i}: hash mismatch (expected ${computed.slice(0, 18)}, got ${hash.slice(0, 18)})`,
      };
    }

    // Verify chain link (except genesis)
    if (i > 0 && block.prevHash !== chain[i - 1].hash) {
      return {
        valid: false,
        length: chain.length,
        brokenAt: i,
        error: `Block #${i}: prevHash does not match block #${i - 1}`,
      };
    }
  }

  return { valid: true, length: chain.length };
}

/**
 * Get chain statistics.
 */
export async function getChainStats(): Promise<{
  totalBlocks: number;
  headHash: string;
  genesisHash: string;
  txTypes: Record<string, number>;
  firstBlock: number;
  lastBlock: number;
}> {
  const chain = await ensureGenesis();
  const txTypes: Record<string, number> = {};

  for (const block of chain) {
    txTypes[block.type] = (txTypes[block.type] || 0) + 1;
  }

  return {
    totalBlocks: chain.length,
    headHash: chain[chain.length - 1].hash,
    genesisHash: chain[0].hash,
    txTypes,
    firstBlock: chain[0].timestamp,
    lastBlock: chain[chain.length - 1].timestamp,
  };
}

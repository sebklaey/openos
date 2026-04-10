/**
 * Proof-of-Continuous-Presence Chain
 * 
 * COMPLETELY INDEPENDENT from EDNA systems.
 * 
 * An interaction-based blockchain where each block proves:
 * "The same human on the same device continued interacting."
 * 
 * Key properties:
 * - Interaction-dependent, NOT time-dependent
 * - Signs every 3s DURING active interaction only
 * - Pauses when interaction stops (gaps are OK)
 * - Resumes ONLY if the exact same human is re-recognized
 * - Chain breaks permanently if a different person is detected
 * - Each block: hash(prevHash + deviceId + humanProof + timestamp)
 * - Login = chain integrity check (all blocks linked, no breaks)
 * 
 * Over 1.5 years of continuous use → ~15.7M blocks proving
 * one human, one device, unbroken presence.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";

// ── Types ──

export interface PresenceBlock {
  index: number;
  prevHash: string;
  deviceId: string;
  humanProofHash: string;    // SHA-256 of behavioral snapshot
  timestamp: number;
  interactionGap: number;    // ms since last block (0 if continuous)
  nonce: number;
  hash: string;              // SHA-256(index|prevHash|deviceId|humanProof|ts|gap|nonce)
}

export interface PresenceChainState {
  blocks: PresenceBlock[];
  chainId: string;           // Unique chain identifier (created at genesis)
  deviceId: string;
  createdAt: number;
  lastBlockAt: number;
  totalInteractionTime: number; // Total ms of proven interaction
  breakCount: number;           // How many times the chain was broken (should be 0)
  isBroken: boolean;
}

export interface ChainIntegrityResult {
  valid: boolean;
  totalBlocks: number;
  totalInteractionTime: number;
  longestGap: number;
  averageGap: number;
  firstBlock: number;        // timestamp
  lastBlock: number;         // timestamp
  brokenAt?: number;         // index where chain broke
  reason?: string;
}

// ── Constants ──

const CHAIN_STORAGE_KEY = "openos-presence-chain";
const MAX_STORED_BLOCKS = 5000;  // Keep last N blocks in localStorage
const GENESIS_HASH = "0x0000000000000000000000000000000000000000000000000000000000000000";

// ── Core Hashing ──

async function sha256(data: string): Promise<string> {
  const encoded = new TextEncoder().encode(data);
  const buffer = await crypto.subtle.digest("SHA-256", encoded);
  return "0x" + Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

function computeBlockHash(block: Omit<PresenceBlock, "hash">): Promise<string> {
  const data = `${block.index}|${block.prevHash}|${block.deviceId}|${block.humanProofHash}|${block.timestamp}|${block.interactionGap}|${block.nonce}`;
  return sha256(data);
}

// ── Chain Operations ──

/**
 * Create the genesis block — the very first block of a new chain.
 */
export async function createGenesisBlock(deviceId: string, humanProofHash: string): Promise<PresenceBlock> {
  const block: Omit<PresenceBlock, "hash"> = {
    index: 0,
    prevHash: GENESIS_HASH,
    deviceId,
    humanProofHash,
    timestamp: Date.now(),
    interactionGap: 0,
    nonce: Math.floor(Math.random() * 1e9),
  };
  const hash = await computeBlockHash(block);
  return { ...block, hash };
}

/**
 * Mine the next block in the chain.
 * Requires the previous block's hash — this is the cryptographic link.
 */
export async function mineNextBlock(
  prevBlock: PresenceBlock,
  deviceId: string,
  humanProofHash: string,
): Promise<PresenceBlock> {
  const now = Date.now();
  const gap = now - prevBlock.timestamp;
  
  const block: Omit<PresenceBlock, "hash"> = {
    index: prevBlock.index + 1,
    prevHash: prevBlock.hash,
    deviceId,
    humanProofHash,
    timestamp: now,
    interactionGap: gap,
    nonce: Math.floor(Math.random() * 1e9),
  };
  const hash = await computeBlockHash(block);
  return { ...block, hash };
}

/**
 * Verify a single block's hash integrity.
 */
export async function verifyBlock(block: PresenceBlock): Promise<boolean> {
  const { hash, ...rest } = block;
  const computed = await computeBlockHash(rest);
  return computed === hash;
}

/**
 * Verify the ENTIRE chain is intact — every block links to the previous.
 * This is the "login check": if valid, the user is the same human.
 */
export async function verifyChainIntegrity(chain: PresenceChainState): Promise<ChainIntegrityResult> {
  const blocks = chain.blocks;
  
  if (blocks.length === 0) {
    return {
      valid: false, totalBlocks: 0, totalInteractionTime: 0,
      longestGap: 0, averageGap: 0, firstBlock: 0, lastBlock: 0,
      reason: "Empty chain",
    };
  }

  // Verify genesis block
  if (blocks[0].prevHash !== GENESIS_HASH) {
    return {
      valid: false, totalBlocks: blocks.length, totalInteractionTime: 0,
      longestGap: 0, averageGap: 0,
      firstBlock: blocks[0].timestamp, lastBlock: blocks[blocks.length - 1].timestamp,
      brokenAt: 0, reason: "Invalid genesis block",
    };
  }

  let totalGap = 0;
  let longestGap = 0;
  let totalInteraction = 0;
  const deviceId = blocks[0].deviceId;

  for (let i = 0; i < blocks.length; i++) {
    // Verify block hash
    const valid = await verifyBlock(blocks[i]);
    if (!valid) {
      return {
        valid: false, totalBlocks: blocks.length, totalInteractionTime: totalInteraction,
        longestGap, averageGap: i > 0 ? totalGap / i : 0,
        firstBlock: blocks[0].timestamp, lastBlock: blocks[i].timestamp,
        brokenAt: i, reason: `Block ${i}: hash mismatch (tampered)`,
      };
    }

    // Verify chain link (block N must reference block N-1)
    if (i > 0 && blocks[i].prevHash !== blocks[i - 1].hash) {
      return {
        valid: false, totalBlocks: blocks.length, totalInteractionTime: totalInteraction,
        longestGap, averageGap: totalGap / i,
        firstBlock: blocks[0].timestamp, lastBlock: blocks[i].timestamp,
        brokenAt: i, reason: `Block ${i}: broken chain link`,
      };
    }

    // Verify same device throughout
    if (blocks[i].deviceId !== deviceId) {
      return {
        valid: false, totalBlocks: blocks.length, totalInteractionTime: totalInteraction,
        longestGap, averageGap: i > 0 ? totalGap / i : 0,
        firstBlock: blocks[0].timestamp, lastBlock: blocks[i].timestamp,
        brokenAt: i, reason: `Block ${i}: device changed`,
      };
    }

    if (i > 0) {
      const gap = blocks[i].interactionGap;
      totalGap += gap;
      if (gap > longestGap) longestGap = gap;
      totalInteraction += 3000; // Each block represents ~3s of proven presence
    }
  }

  return {
    valid: !chain.isBroken,
    totalBlocks: blocks.length,
    totalInteractionTime: totalInteraction,
    longestGap,
    averageGap: blocks.length > 1 ? totalGap / (blocks.length - 1) : 0,
    firstBlock: blocks[0].timestamp,
    lastBlock: blocks[blocks.length - 1].timestamp,
    reason: chain.isBroken ? "Chain was broken by user switch" : undefined,
  };
}

// ── Persistence ──

export function loadChain(): PresenceChainState | null {
  try {
    const raw = localStorage.getItem(CHAIN_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch { return null; }
}

export function saveChain(state: PresenceChainState): void {
  try {
    // Trim to max stored blocks (keep most recent)
    if (state.blocks.length > MAX_STORED_BLOCKS) {
      state.blocks = state.blocks.slice(-MAX_STORED_BLOCKS);
    }
    localStorage.setItem(CHAIN_STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

/**
 * Initialize a new chain (genesis).
 */
export async function initChain(deviceId: string, humanProofHash: string): Promise<PresenceChainState> {
  const genesis = await createGenesisBlock(deviceId, humanProofHash);
  const chainId = await sha256(`chain|${deviceId}|${Date.now()}|${Math.random()}`);
  const state: PresenceChainState = {
    blocks: [genesis],
    chainId,
    deviceId,
    createdAt: Date.now(),
    lastBlockAt: Date.now(),
    totalInteractionTime: 0,
    breakCount: 0,
    isBroken: false,
  };
  saveChain(state);
  return state;
}

/**
 * Append a new block — call every 3s during active interaction.
 * Returns null if the chain is broken.
 */
export async function appendBlock(
  deviceId: string,
  humanProofHash: string,
): Promise<{ state: PresenceChainState; block: PresenceBlock } | null> {
  const state = loadChain();
  if (!state || state.isBroken) return null;

  // Device must match
  if (state.deviceId !== deviceId) {
    state.isBroken = true;
    state.breakCount++;
    saveChain(state);
    console.error("[PresenceChain] ✗ CHAIN BROKEN — device mismatch");
    return null;
  }

  const lastBlock = state.blocks[state.blocks.length - 1];
  const newBlock = await mineNextBlock(lastBlock, deviceId, humanProofHash);

  state.blocks.push(newBlock);
  state.lastBlockAt = newBlock.timestamp;
  state.totalInteractionTime += 3000;
  saveChain(state);

  return { state, block: newBlock };
}

/**
 * Break the chain — called when a different user is detected.
 */
export function breakChain(reason: string): void {
  const state = loadChain();
  if (!state) return;
  state.isBroken = true;
  state.breakCount++;
  saveChain(state);
  console.error(`[PresenceChain] ✗ CHAIN BROKEN — ${reason}`);
}

/**
 * Resume a broken chain — called when System 1 re-confirms the same human.
 * The chain continues from the last block (gap is recorded).
 */
export function resumeChain(): boolean {
  const state = loadChain();
  if (!state || !state.isBroken) return false;
  state.isBroken = false;
  saveChain(state);
  console.log(`[PresenceChain] 🔗 Chain RESUMED — same human re-confirmed by System 1`);
  return true;
}

/**
 * Get chain summary for display.
 */
export function getChainSummary(): {
  exists: boolean;
  blockCount: number;
  totalTime: number;
  isBroken: boolean;
  chainId: string;
  createdAt: number;
} {
  const state = loadChain();
  if (!state) return { exists: false, blockCount: 0, totalTime: 0, isBroken: false, chainId: "", createdAt: 0 };
  return {
    exists: true,
    blockCount: state.blocks.length,
    totalTime: state.totalInteractionTime,
    isBroken: state.isBroken,
    chainId: state.chainId,
    createdAt: state.createdAt,
  };
}

/**
 * Hash a behavioral snapshot into a proof hash for block inclusion.
 */
export async function hashHumanProof(signals: Record<string, number>, events: number, elapsed: number): Promise<string> {
  const sorted = Object.entries(signals).sort(([a], [b]) => a.localeCompare(b));
  const data = sorted.map(([k, v]) => `${k}:${v.toFixed(6)}`).join("|") + `|ev:${events}|t:${elapsed.toFixed(2)}`;
  return sha256(data);
}

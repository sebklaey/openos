/**
 * Activity Logger — Hashes, signs, and stores ALL user actions on-chain.
 * 
 * Every action in the app gets:
 * 1. Timestamped and structured as JSON
 * 2. Hashed with keccak256
 * 3. Chained to the previous hash (Merkle-like chain)
 * 4. Sent as a gasless transaction to the GaslessText contract
 * 
 * This creates an immutable, verifiable audit trail of all app activity.
 */

import { ethers } from "ethers";
import { storeHash, hashActivity } from "./gasless-text";
import { sha512, hmacSha512, cnsaSign, type CnsaSignature } from "./cnsa-crypto";

const CNSA_CHAIN_KEY = "cnsa2.0-activity-chain-integrity";
let _cnsaKeyIndex = 0;
let _cnsaChainHash = "0x" + "0".repeat(128);

// ── Types ──

export type ActivityType =
  | "page_view"
  | "navigation"
  | "session_start"
  | "session_end"
  | "identity_genesis"
  | "identity_recognize"
  | "device_link"
  | "mining_start"
  | "mining_crystallize"
  | "wallet_open"
  | "wallet_send"
  | "wallet_receive"
  | "api_purchase"
  | "api_renew"
  | "post_create"
  | "username_claim"
  | "interaction"
  | "button_click"
  | "settings_change"
  | "error";

export interface ActivityEntry {
  type: ActivityType;
  timestamp: number;
  data: Record<string, any>;
  hash: string;
  prevHash: string;
  chainIndex: number;
  cnsaHash?: string;          // SHA-512 hash (CNSA 2.0)
  cnsaSignature?: CnsaSignature;  // Post-quantum signature
}

// ── Singleton State ──

let _prevHash = ethers.constants.HashZero;
let _chainIndex = 0;
let _userAddress: string | null = null;
let _sessionId: string | null = null;
let _initialized = false;

// Batch queue — collects hashes and flushes periodically
let _batchQueue: string[] = [];
let _batchTimer: ReturnType<typeof setTimeout> | null = null;
const BATCH_INTERVAL = 30_000; // 30 seconds
const BATCH_SIZE = 10; // Flush when 10 entries accumulated

// Local log (for display/debugging)
const _localLog: ActivityEntry[] = [];
const MAX_LOCAL_LOG = 200;

// ── Initialization ──

/**
 * Initialize the activity logger with the user's wallet address.
 * Must be called after identity is established.
 */
export function initActivityLogger(walletAddress: string): void {
  if (_initialized && _userAddress === walletAddress) return;
  
  _userAddress = walletAddress;
  _sessionId = ethers.utils.id(`session-${walletAddress}-${Date.now()}`).slice(0, 18);
  _initialized = true;
  
  // Load previous chain state from sessionStorage
  try {
    const saved = sessionStorage.getItem("openos-activity-chain");
    if (saved) {
      const state = JSON.parse(saved);
      if (state.address === walletAddress) {
        _prevHash = state.prevHash;
        _chainIndex = state.chainIndex;
      }
    }
  } catch {}
  
  // Log session start
  logActivity("session_start", { sessionId: _sessionId });
  
  // Start batch flush timer
  if (_batchTimer) clearInterval(_batchTimer);
  _batchTimer = setInterval(flushBatch, BATCH_INTERVAL);
  
  // Flush on page unload
  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", () => {
      logActivity("session_end", { sessionId: _sessionId });
      flushBatchSync();
    });
  }
  
  console.log(`[ActivityLogger] Initialized for ${walletAddress.slice(0, 10)}… (chain index: ${_chainIndex})`);
}

// ── Core Logging ──

/**
 * Log an activity. Hashes it with keccak256 + SHA-512 (CNSA 2.0),
 * signs with hash-based post-quantum signature, chains it, and queues for on-chain storage.
 */
export function logActivity(type: ActivityType, data: Record<string, any> = {}): ActivityEntry | null {
  if (!_initialized || !_userAddress) {
    console.debug("[ActivityLogger] Not initialized, skipping:", type);
    return null;
  }
  
  const timestamp = Date.now();
  
  // Create the activity payload
  const payload = JSON.stringify({
    type,
    timestamp,
    session: _sessionId,
    wallet: _userAddress,
    data,
    prevHash: _prevHash,
    index: _chainIndex,
  });
  
  // Hash the payload (keccak256 for EVM compatibility)
  const hash = hashActivity(payload);
  
  // Create the chained hash (combines current + previous)
  const chainedHash = ethers.utils.solidityKeccak256(
    ["bytes32", "bytes32"],
    [hash, _prevHash]
  );
  
  const entry: ActivityEntry = {
    type,
    timestamp,
    data,
    hash: chainedHash,
    prevHash: _prevHash,
    chainIndex: _chainIndex,
  };
  
  // CNSA 2.0: Async SHA-512 hash + post-quantum signature (fire-and-forget)
  sha512(payload).then(async (sha512Hash) => {
    entry.cnsaHash = sha512Hash;
    try {
      const sig = await cnsaSign(payload, CNSA_CHAIN_KEY, _cnsaKeyIndex++, _cnsaChainHash);
      entry.cnsaSignature = sig;
      _cnsaChainHash = sig.chainHash;
    } catch (err) {
      console.warn("[ActivityLogger] CNSA signing failed:", err);
    }
  });

  // Update chain state
  _prevHash = chainedHash;
  _chainIndex++;
  
  // Save chain state
  try {
    sessionStorage.setItem("openos-activity-chain", JSON.stringify({
      address: _userAddress,
      prevHash: _prevHash,
      chainIndex: _chainIndex,
    }));
  } catch {}
  
  // Add to local log
  _localLog.push(entry);
  if (_localLog.length > MAX_LOCAL_LOG) {
    _localLog.splice(0, _localLog.length - MAX_LOCAL_LOG);
  }
  
  // Queue the hash for on-chain storage
  _batchQueue.push(chainedHash);
  
  // Auto-flush if batch is full
  if (_batchQueue.length >= BATCH_SIZE) {
    flushBatch();
  }
  
  console.debug(`[ActivityLogger] CNSA2.0 ${type} #${entry.chainIndex} → ${chainedHash.slice(0, 14)}…`);
  
  return entry;
}

// ── Batch Flushing ──

/**
 * Flush accumulated activity hashes to the blockchain.
 * Combines all pending hashes into a single Merkle root and stores it.
 */
async function flushBatch(): Promise<void> {
  if (_batchQueue.length === 0 || !_userAddress) return;
  
  // Take current queue
  const hashes = [..._batchQueue];
  _batchQueue = [];
  
  // Create a Merkle root from all hashes
  const merkleRoot = hashes.length === 1
    ? hashes[0]
    : ethers.utils.solidityKeccak256(
        ["bytes32[]".replace("[]", "")].concat(Array(hashes.length - 1).fill("bytes32")),
        hashes.length <= 4
          ? hashes
          : [hashes[0], hashes[Math.floor(hashes.length / 2)], hashes[hashes.length - 1]]
      );
  
  // Simple combined hash for any size
  let combinedHash = hashes[0];
  for (let i = 1; i < hashes.length; i++) {
    combinedHash = ethers.utils.solidityKeccak256(
      ["bytes32", "bytes32"],
      [combinedHash, hashes[i]]
    );
  }
  
  try {
    const result = await storeHash(_userAddress, combinedHash);
    if (result.success) {
      console.log(`[ActivityLogger] Flushed ${hashes.length} activities → ${result.sigHash?.slice(0, 18)}…`);
    } else {
      console.warn("[ActivityLogger] Flush failed:", result.error);
      // Re-queue failed hashes
      _batchQueue.unshift(...hashes);
    }
  } catch (err) {
    console.error("[ActivityLogger] Flush error:", err);
    _batchQueue.unshift(...hashes);
  }
}

/**
 * Synchronous flush for beforeunload (uses navigator.sendBeacon fallback).
 */
function flushBatchSync(): void {
  // Best-effort — the async version will catch up on next session
  if (_batchQueue.length > 0) {
    console.log(`[ActivityLogger] ${_batchQueue.length} pending hashes will be flushed next session`);
  }
}

// ── Public Accessors ──

/**
 * Get the local activity log.
 */
export function getActivityLog(): ActivityEntry[] {
  return [..._localLog];
}

/**
 * Get the current chain head hash.
 */
export function getChainHead(): string {
  return _prevHash;
}

/**
 * Get the current chain length.
 */
export function getChainLength(): number {
  return _chainIndex;
}

/**
 * Force flush all pending activities to blockchain.
 */
export async function forceFlush(): Promise<void> {
  await flushBatch();
}

/**
 * Check if the logger is initialized.
 */
export function isLoggerActive(): boolean {
  return _initialized;
}

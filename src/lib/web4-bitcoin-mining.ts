/**
 * Web4 Bitcoin Mining — Signature-Based Proof of Activity
 * 
 * Mimics Bitcoin's 2009 mining but with signature activity instead of hardware.
 * 21,000,000 BTC deployed and locked in a mining contract.
 * Users mine by being active in the Web4 chain — every signature = hash power.
 * 
 * Halving schedule (like Bitcoin):
 * - Block reward starts at 50 BTC
 * - Halves every 210,000 blocks
 * - Total supply: 21,000,000 BTC (geometric series converges exactly)
 * 
 * A "block" = a batch of user signatures. Mining is automatic and instant.
 * No buttons, no waiting — if you're active, you're mining.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, hashActivity, getCertificateCount } from "./gasless-text";

// ── Constants ──

const BTC_STORAGE_KEY = "web4_btc_mining";
const TOTAL_SUPPLY = 21_000_000;
const INITIAL_BLOCK_REWARD = 50;
const HALVING_INTERVAL = 210_000; // blocks
const SIGS_PER_BLOCK = 5; // 5 signatures = 1 block mined

// Contract address for the BTC mining pool (deterministic)
export const BTC_MINING_CONTRACT = "0xBTC21000000000000000000000000000000002009";

// ── Types ──

interface BtcMiningState {
  deployed: boolean;
  deploySignature: string;
  deployedAt: number;
  totalMined: number;
  totalBlocks: number;
  remainingSupply: number;
  miners: Record<string, MinerState>;
  miningLog: MiningEvent[];
}

interface MinerState {
  address: string;
  balance: number;
  totalMined: number;
  blocksFound: number;
  lastMinedAt: number;
  lastSignatureCount: number; // track signature count to detect new activity
}

interface MiningEvent {
  miner: string;
  blockNumber: number;
  reward: number;
  signature: string;
  timestamp: number;
  halvingEpoch: number;
}

// ── Storage ──

function loadState(): BtcMiningState {
  try {
    const raw = localStorage.getItem(BTC_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { }
  return {
    deployed: false, deploySignature: "", deployedAt: 0,
    totalMined: 0, totalBlocks: 0, remainingSupply: TOTAL_SUPPLY,
    miners: {}, miningLog: [],
  };
}

function saveState(s: BtcMiningState) {
  // Keep log bounded
  if (s.miningLog.length > 500) s.miningLog = s.miningLog.slice(-500);
  localStorage.setItem(BTC_STORAGE_KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent("web4:change", { detail: { source: "btc-mining" } }));
}

// ── Mining Math ──

/** Get block reward at a given block height (halving schedule) */
export function getBlockReward(blockHeight: number): number {
  const epoch = Math.floor(blockHeight / HALVING_INTERVAL);
  if (epoch >= 33) return 0; // After ~33 halvings, reward is negligible
  return INITIAL_BLOCK_REWARD / Math.pow(2, epoch);
}

/** Get current halving epoch */
export function getHalvingEpoch(blockHeight: number): number {
  return Math.floor(blockHeight / HALVING_INTERVAL);
}

/** Blocks until next halving */
export function blocksUntilHalving(blockHeight: number): number {
  return HALVING_INTERVAL - (blockHeight % HALVING_INTERVAL);
}

/** Percentage of total supply mined */
export function percentMined(totalMined: number): number {
  return (totalMined / TOTAL_SUPPLY) * 100;
}

// ── Deploy Contract ──

/** Deploy the BTC mining contract — creates 21M BTC locked in the pool */
export async function deployBtcMiningContract(deployer: string): Promise<{
  success: boolean; signature?: string; error?: string;
}> {
  const state = loadState();
  if (state.deployed) return { success: false, error: "BTC mining contract already deployed" };

  const data = hashActivity(
    `web4-btc-mining-deploy:${TOTAL_SUPPLY}:${deployer}:${Date.now()}`
  );
  const result = await storeHash(deployer, data);
  if (!result.success) return { success: false, error: result.error };

  state.deployed = true;
  state.deploySignature = result.signature;
  state.deployedAt = Date.now();
  state.remainingSupply = TOTAL_SUPPLY;
  state.totalMined = 0;
  state.totalBlocks = 0;
  saveState(state);

  console.log(`[Web4-BTC] Mining contract deployed — 21,000,000 BTC locked. Signature: ${result.sigHash.slice(0, 18)}`);
  return { success: true, signature: result.signature };
}

// ── Auto-Mining ──

/**
 * Mine BTC based on signature activity delta.
 * Called automatically — checks how many new signatures since last mine.
 * Every SIGS_PER_BLOCK new signatures = 1 block mined.
 * Returns reward amount if mining happened.
 */
export async function autoMine(minerIdentity: string): Promise<{
  mined: boolean; reward: number; newBlocks: number; blockHeight: number;
}> {
  const state = loadState();
  
  // Auto-deploy if not yet deployed
  if (!state.deployed) {
    const deploy = await deployBtcMiningContract(minerIdentity);
    if (!deploy.success) return { mined: false, reward: 0, newBlocks: 0, blockHeight: 0 };
  }

  // No more BTC to mine
  if (state.remainingSupply <= 0) {
    return { mined: false, reward: 0, newBlocks: 0, blockHeight: state.totalBlocks };
  }

  const currentSigCount = getCertificateCount();
  
  // Init miner if new
  if (!state.miners[minerIdentity]) {
    state.miners[minerIdentity] = {
      address: minerIdentity,
      balance: 0, totalMined: 0, blocksFound: 0,
      lastMinedAt: Date.now(),
      lastSignatureCount: currentSigCount,
    };
    saveState(state);
    return { mined: false, reward: 0, newBlocks: 0, blockHeight: state.totalBlocks };
  }

  const miner = state.miners[minerIdentity];
  const newSigs = currentSigCount - miner.lastSignatureCount;
  
  if (newSigs < SIGS_PER_BLOCK) {
    return { mined: false, reward: 0, newBlocks: 0, blockHeight: state.totalBlocks };
  }

  // Calculate blocks mined
  const blocksToMine = Math.floor(newSigs / SIGS_PER_BLOCK);
  let totalReward = 0;

  for (let i = 0; i < blocksToMine; i++) {
    const blockHeight = state.totalBlocks;
    const reward = getBlockReward(blockHeight);
    
    if (reward <= 0 || state.remainingSupply <= 0) break;
    
    const actualReward = Math.min(reward, state.remainingSupply);
    totalReward += actualReward;
    state.totalBlocks++;
    state.totalMined += actualReward;
    state.remainingSupply -= actualReward;

    // Sign the block
    const blockData = hashActivity(
      `web4-btc-block:${blockHeight}:${minerIdentity}:${actualReward}:${Date.now()}`
    );
    const sig = await storeHash(minerIdentity, blockData);

    state.miningLog.push({
      miner: minerIdentity,
      blockNumber: blockHeight,
      reward: actualReward,
      signature: sig.success ? sig.signature : "",
      timestamp: Date.now(),
      halvingEpoch: getHalvingEpoch(blockHeight),
    });
  }

  if (totalReward > 0) {
    miner.balance += totalReward;
    miner.totalMined += totalReward;
    miner.blocksFound += blocksToMine;
    miner.lastMinedAt = Date.now();
    miner.lastSignatureCount = currentSigCount;
    saveState(state);

    console.log(
      `[Web4-BTC] ⛏ Mined ${totalReward.toFixed(8)} BTC (${blocksToMine} blocks) ` +
      `Block #${state.totalBlocks} | Reward: ${getBlockReward(state.totalBlocks).toFixed(8)} BTC/block | ` +
      `${percentMined(state.totalMined).toFixed(4)}% mined`
    );
  } else {
    miner.lastSignatureCount = currentSigCount;
    saveState(state);
  }

  return {
    mined: totalReward > 0,
    reward: totalReward,
    newBlocks: blocksToMine,
    blockHeight: state.totalBlocks,
  };
}

// ── Read API ──

export function getBtcBalance(minerIdentity: string): number {
  const state = loadState();
  return state.miners[minerIdentity]?.balance || 0;
}

export function getBtcMiningStats(): {
  deployed: boolean;
  totalMined: number;
  remainingSupply: number;
  totalBlocks: number;
  currentReward: number;
  halvingEpoch: number;
  blocksUntilHalving: number;
  percentMined: number;
  minerCount: number;
  deployedAt: number;
} {
  const state = loadState();
  return {
    deployed: state.deployed,
    totalMined: state.totalMined,
    remainingSupply: state.remainingSupply,
    totalBlocks: state.totalBlocks,
    currentReward: getBlockReward(state.totalBlocks),
    halvingEpoch: getHalvingEpoch(state.totalBlocks),
    blocksUntilHalving: blocksUntilHalving(state.totalBlocks),
    percentMined: percentMined(state.totalMined),
    minerCount: Object.keys(state.miners).length,
    deployedAt: state.deployedAt,
  };
}

export function getMinerStats(minerIdentity: string): MinerState | null {
  const state = loadState();
  return state.miners[minerIdentity] || null;
}

export function getRecentBlocks(count = 20): MiningEvent[] {
  const state = loadState();
  return state.miningLog.slice(-count).reverse();
}

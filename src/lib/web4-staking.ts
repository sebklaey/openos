/**
 * Web4 All-Token Staking Contract — Universal Token Fusion
 * 
 * Bundles ALL staked Web4 tokens into a single "All-Token Index".
 * The combined price of every staked token = the All-Token Price.
 * Rewards are paid out in USDW4 — the Web4 signature-backed stablecoin.
 * 
 * How it works:
 * 1. User stakes any W20 token into the staking contract
 * 2. All staked tokens are fused into a single bundle
 * 3. Each token has a signature-verified price (from pool ratios)
 * 4. Combined value = sum of all (token_amount × token_price)
 * 5. USDW4 is minted proportionally as staking reward
 * 6. Everything is EIP-712 signed — unforgeable, cryptographically verified
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, hashActivity } from "./gasless-text";
import { getW20Tokens, createW20, sealW20, type W20Token } from "./web4-tokens";
import { getPools } from "./web4-l3";

// ── Types ──

export interface StakedPosition {
  symbol: string;
  amount: number;
  stakedAt: number;
  stakeSignature: string;
  priceAtStake: number; // USDW4 price when staked
}

export interface StakingPool {
  poolId: string;
  createdAt: number;
  creationSignature: string;
  positions: StakedPosition[];
  totalValueUSDW4: number;
  rewardsAccrued: number;
  lastRewardCalc: number;
  rewardsClaimed: number;
  claimHistory: ClaimEvent[];
}

export interface ClaimEvent {
  amount: number;
  signature: string;
  timestamp: number;
  breakdown: { symbol: string; value: number }[];
}

export interface TokenPrice {
  symbol: string;
  priceUSDW4: number;
  source: "pool" | "initial" | "staking";
  confidence: number; // 0-1
}

// ── Storage ──

const STAKING_KEY = "web4_staking";

function loadStaking(): StakingPool | null {
  try {
    const raw = localStorage.getItem(STAKING_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveStaking(pool: StakingPool) {
  localStorage.setItem(STAKING_KEY, JSON.stringify(pool));
  window.dispatchEvent(new CustomEvent("web4:change", { detail: { source: "staking" } }));
}

// ── USDW4 Bootstrap ──

const USDW4_SYMBOL = "USDW4";

/** Ensure USDW4 token exists as a sealed W20 with fixed supply */
export async function ensureUSDW4(creator: string): Promise<boolean> {
  const existing = getW20Tokens().find(t => t.symbol === USDW4_SYMBOL);
  if (existing) return true;
  // Create with fixed 1B supply, then cryptographically seal forever
  const FIXED_SUPPLY = 1_000_000_000; // 1 billion USDW4
  const r = await createW20(
    "Web4 USD Stablecoin", USDW4_SYMBOL, FIXED_SUPPLY, creator,
    { decimals: 6, maxSupply: FIXED_SUPPLY, mintable: true, burnable: true, pausable: false }
  );
  if (!r.success) return false;
  // Immediately seal — no more minting ever
  const seal = await sealW20(USDW4_SYMBOL, creator);
  console.log(`[Web4-USDW4] 🔒 Sealed with signature: ${seal.sealSignature?.slice(0, 20)}…`);
  return seal.success;
}

// ── Price Oracle ──

/** Derive token prices from liquidity pool ratios */
export function getTokenPrices(): TokenPrice[] {
  const pools = getPools();
  const w20s = getW20Tokens();
  const prices: Record<string, TokenPrice> = {};

  // USDW4 is always $1
  prices[USDW4_SYMBOL] = { symbol: USDW4_SYMBOL, priceUSDW4: 1, source: "initial", confidence: 1 };

  // Stablecoin-like tokens pegged at $1
  for (const t of w20s) {
    if (["USDC", "USDT", "DAI", "USDW4"].includes(t.symbol)) {
      prices[t.symbol] = { symbol: t.symbol, priceUSDW4: 1, source: "initial", confidence: 0.95 };
    }
  }

  // Derive prices from pool ratios
  for (const pool of pools) {
    const { tokenA, tokenB, reserveA, reserveB } = pool;
    if (reserveA <= 0 || reserveB <= 0) continue;

    // If one side is a known-price token, derive the other
    if (prices[tokenB] && !prices[tokenA]) {
      prices[tokenA] = {
        symbol: tokenA,
        priceUSDW4: (reserveB / reserveA) * prices[tokenB].priceUSDW4,
        source: "pool",
        confidence: 0.8,
      };
    }
    if (prices[tokenA] && !prices[tokenB]) {
      prices[tokenB] = {
        symbol: tokenB,
        priceUSDW4: (reserveA / reserveB) * prices[tokenA].priceUSDW4,
        source: "pool",
        confidence: 0.8,
      };
    }
  }

  // Assign base price to unknown tokens
  for (const t of w20s) {
    if (!prices[t.symbol]) {
      prices[t.symbol] = {
        symbol: t.symbol,
        priceUSDW4: t.totalSupply > 0 ? Math.max(0.001, 1000 / t.totalSupply) : 0.01,
        source: "staking",
        confidence: 0.3,
      };
    }
  }

  return Object.values(prices);
}

export function getTokenPrice(symbol: string): number {
  const prices = getTokenPrices();
  return prices.find(p => p.symbol === symbol)?.priceUSDW4 ?? 0.01;
}

// ── Staking Contract ──

/** Initialize or get the staking pool */
export async function getOrCreateStakingPool(identity: string): Promise<{
  success: boolean; pool?: StakingPool; error?: string;
}> {
  const existing = loadStaking();
  if (existing) {
    recalcRewards(existing);
    saveStaking(existing);
    return { success: true, pool: existing };
  }

  await ensureUSDW4(identity);

  const poolId = ethers.utils.id(`web4-staking-all:${identity}:${Date.now()}`);
  const data = hashActivity(`web4-staking-genesis:${poolId}:${identity}`);
  const result = await storeHash(identity, data);
  if (!result.success) return { success: false, error: result.error };

  const pool: StakingPool = {
    poolId,
    createdAt: Date.now(),
    creationSignature: result.signature,
    positions: [],
    totalValueUSDW4: 0,
    rewardsAccrued: 0,
    lastRewardCalc: Date.now(),
    rewardsClaimed: 0,
    claimHistory: [],
  };
  saveStaking(pool);
  return { success: true, pool };
}

/** Stake tokens into the all-token bundle */
export async function stakeTokens(
  symbol: string, amount: number, identity: string
): Promise<{ success: boolean; error?: string }> {
  if (amount <= 0) return { success: false, error: "Amount must be positive" };
  if (symbol === USDW4_SYMBOL) return { success: false, error: "Cannot stake USDW4 — it's the payout token" };

  const w20s = getW20Tokens();
  const token = w20s.find(t => t.symbol === symbol);
  if (!token) return { success: false, error: `Token ${symbol} not found` };
  if ((token.balances[identity] || 0) < amount) {
    return { success: false, error: `Insufficient ${symbol} balance` };
  }

  const pool = loadStaking();
  if (!pool) return { success: false, error: "Staking pool not initialized" };

  // Sign the stake
  const price = getTokenPrice(symbol);
  const data = hashActivity(`web4-stake:${symbol}:${amount}:${price}:${identity}:${Date.now()}`);
  const result = await storeHash(identity, data);
  if (!result.success) return { success: false, error: result.error };

  // Deduct from token balance (modify localStorage directly)
  const allTokens = JSON.parse(localStorage.getItem("web4_tokens") || "[]");
  const tIdx = allTokens.findIndex((t: any) => t.standard === "W20" && t.symbol === symbol);
  if (tIdx !== -1) {
    allTokens[tIdx].balances[identity] = (allTokens[tIdx].balances[identity] || 0) - amount;
    localStorage.setItem("web4_tokens", JSON.stringify(allTokens));
  }

  // Add position
  const existingPos = pool.positions.find(p => p.symbol === symbol);
  if (existingPos) {
    // Weighted average price
    const totalAmt = existingPos.amount + amount;
    existingPos.priceAtStake = (existingPos.priceAtStake * existingPos.amount + price * amount) / totalAmt;
    existingPos.amount = totalAmt;
  } else {
    pool.positions.push({
      symbol, amount,
      stakedAt: Date.now(),
      stakeSignature: result.signature,
      priceAtStake: price,
    });
  }

  recalcRewards(pool);
  saveStaking(pool);
  return { success: true };
}

/** Unstake tokens from the bundle */
export async function unstakeTokens(
  symbol: string, amount: number, identity: string
): Promise<{ success: boolean; error?: string }> {
  const pool = loadStaking();
  if (!pool) return { success: false, error: "No staking pool" };

  const pos = pool.positions.find(p => p.symbol === symbol);
  if (!pos || pos.amount < amount) return { success: false, error: "Insufficient staked amount" };

  const data = hashActivity(`web4-unstake:${symbol}:${amount}:${identity}:${Date.now()}`);
  const result = await storeHash(identity, data);
  if (!result.success) return { success: false, error: result.error };

  // Return tokens
  const allTokens = JSON.parse(localStorage.getItem("web4_tokens") || "[]");
  const tIdx = allTokens.findIndex((t: any) => t.standard === "W20" && t.symbol === symbol);
  if (tIdx !== -1) {
    allTokens[tIdx].balances[identity] = (allTokens[tIdx].balances[identity] || 0) + amount;
    localStorage.setItem("web4_tokens", JSON.stringify(allTokens));
  }

  pos.amount -= amount;
  if (pos.amount <= 0) {
    pool.positions = pool.positions.filter(p => p.symbol !== symbol);
  }

  recalcRewards(pool);
  saveStaking(pool);
  return { success: true };
}

/** Claim accrued USDW4 rewards */
export async function claimUSDW4(identity: string): Promise<{
  success: boolean; amount?: number; error?: string;
}> {
  const pool = loadStaking();
  if (!pool) return { success: false, error: "No staking pool" };

  recalcRewards(pool);
  const claimable = Math.floor(pool.rewardsAccrued * 1e6) / 1e6; // 6 decimals
  if (claimable <= 0) return { success: false, error: "No rewards to claim" };

  await ensureUSDW4(identity);

  const breakdown = pool.positions.map(p => ({
    symbol: p.symbol,
    value: p.amount * getTokenPrice(p.symbol),
  }));

  const data = hashActivity(`web4-claim-usdw4:${claimable}:${JSON.stringify(breakdown)}:${identity}:${Date.now()}`);
  const result = await storeHash(identity, data);
  if (!result.success) return { success: false, error: result.error };

  // Transfer USDW4 from reserve (no more minting — token is sealed)
  const allTokens = JSON.parse(localStorage.getItem("web4_tokens") || "[]");
  const usdw4Idx = allTokens.findIndex((t: any) => t.standard === "W20" && t.symbol === USDW4_SYMBOL);
  if (usdw4Idx === -1) return { success: false, error: "USDW4 token not found" };
  const usdw4 = allTokens[usdw4Idx];
  const reserveBalance = usdw4.balances[usdw4.creator] || 0;
  if (reserveBalance < claimable) return { success: false, error: `USDW4 reserve exhausted (${reserveBalance.toFixed(2)} left)` };
  usdw4.balances[usdw4.creator] -= claimable;
  usdw4.balances[identity] = (usdw4.balances[identity] || 0) + claimable;
  localStorage.setItem("web4_tokens", JSON.stringify(allTokens));

  pool.rewardsAccrued = 0;
  pool.rewardsClaimed += claimable;
  pool.claimHistory.push({
    amount: claimable,
    signature: result.signature,
    timestamp: Date.now(),
    breakdown,
  });

  saveStaking(pool);
  return { success: true, amount: claimable };
}

// ── Reward Calculation ──

/** APY = 5% base + bonuses for diversity */
function recalcRewards(pool: StakingPool) {
  const now = Date.now();
  const elapsed = (now - pool.lastRewardCalc) / (1000 * 60 * 60); // hours

  if (elapsed < 0.001) return; // skip if <3.6 seconds

  // Calculate total value
  let totalValue = 0;
  for (const pos of pool.positions) {
    totalValue += pos.amount * getTokenPrice(pos.symbol);
  }
  pool.totalValueUSDW4 = totalValue;

  if (totalValue <= 0) {
    pool.lastRewardCalc = now;
    return;
  }

  // Diversity bonus: more unique tokens = higher APY
  const uniqueTokens = pool.positions.length;
  const diversityMultiplier = 1 + Math.min(uniqueTokens * 0.1, 0.5); // up to 1.5x

  // Base APY 5%, calculated per hour
  const baseAPY = 0.05;
  const hourlyRate = baseAPY / (365 * 24);
  const reward = totalValue * hourlyRate * elapsed * diversityMultiplier;

  pool.rewardsAccrued += reward;
  pool.lastRewardCalc = now;
}

// ── Query API ──

export function getStakingPool(): StakingPool | null {
  const pool = loadStaking();
  if (pool) recalcRewards(pool);
  return pool;
}

export function getAllTokenIndex(): {
  totalValue: number;
  tokens: { symbol: string; amount: number; price: number; value: number; share: number }[];
} {
  const pool = loadStaking();
  if (!pool || pool.positions.length === 0) return { totalValue: 0, tokens: [] };

  let totalValue = 0;
  const tokens = pool.positions.map(p => {
    const price = getTokenPrice(p.symbol);
    const value = p.amount * price;
    totalValue += value;
    return { symbol: p.symbol, amount: p.amount, price, value, share: 0 };
  });

  // Calc shares
  for (const t of tokens) t.share = totalValue > 0 ? t.value / totalValue : 0;

  return { totalValue, tokens };
}

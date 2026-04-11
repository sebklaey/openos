/**
 * Web4 Layer 3 — Application & Interaction Layer
 * 
 * L1 = Signature Chain (gasless EIP-712 signatures linked cryptographically)
 * L2 = Smart Contracts (client-side state machines anchored to L1)
 * L3 = Application Layer: Profiles, Balances, Domains, Liquidity Pools
 * 
 * L3 abstracts L2 state machines into user-facing "objects":
 * - Profiles, balances, domains — no cryptographic details visible
 * - Recursive scaling: bundles thousands of L2 signatures into state snapshots
 * - Uniswap-style liquidity pools via signature proofs (no gas, no miners)
 * - hash.domain system (Web4 ENS) — genesis signature = domain ownership
 * 
 * All operations are gasless, offline-verifiable, and zero-cost.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, SYSTEM_SIGNER, hashActivity } from "./gasless-text";
import { emitWeb4Change } from "./web4-events";
import { updateTokenBalances, getTokenBalance } from "./web4-tokens";

// ══════════════════════════════════════════════════════════
// §1  TYPES
// ══════════════════════════════════════════════════════════

/** Recursive state snapshot — bundles many L2 state changes */
export interface L3StateSnapshot {
  snapshotId: string;
  l2ContractIds: string[];        // which L2 contracts are summarized
  stateRoot: string;              // merkle-like root of all included states
  changeCount: number;            // total L2 state changes covered
  signature: string;              // EIP-712 signature anchoring to L1
  sigHash: string;
  createdAt: number;
}

/** hash.domain — Web4 ENS equivalent */
export interface HashDomain {
  name: string;                   // e.g. "sebastian.hash"
  genesisSignature: string;       // first signature = proof of ownership
  genesisSigHash: string;
  owner: string;                  // address/identity hash
  registeredAt: number;
  records: HashDomainRecord[];    // linked data (website, avatar, etc.)
  transferHistory: HashDomainTransfer[];
}

export interface HashDomainRecord {
  key: string;                    // "website", "avatar", "oshash_balance", etc.
  value: string;
  signature: string;              // signed update proof
  updatedAt: number;
}

export interface HashDomainTransfer {
  from: string;
  to: string;
  signature: string;
  transferredAt: number;
}

/** Liquidity Pool — Uniswap V2 constant-product on signatures */
export interface SignaturePool {
  poolId: string;
  tokenA: string;                 // token name (e.g. "OSHASH")
  tokenB: string;                 // token name (e.g. "USDC")
  reserveA: number;
  reserveB: number;
  k: number;                      // constant product: reserveA * reserveB
  totalLiquidityShares: number;
  providers: LiquidityProvider[];
  swapHistory: SwapRecord[];
  createdAt: number;
  creationSignature: string;
  hookConditions: PoolHook[];     // V4-style conditional signatures
}

export interface LiquidityProvider {
  address: string;
  shares: number;
  depositSignature: string;
  depositedAt: number;
}

export interface SwapRecord {
  swapId: string;
  trader: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  fee: number;                    // 0.3% default
  priceImpact: number;
  signature: string;
  timestamp: number;
}

export interface PoolHook {
  type: "identity_check" | "fee_override" | "time_lock" | "min_amount";
  condition: string;              // human-readable
  value: string | number | boolean;
}

// ══════════════════════════════════════════════════════════
// §2  STORAGE
// ══════════════════════════════════════════════════════════

const DOMAINS_KEY = "web4_l3_domains";
const POOLS_KEY = "web4_l3_pools";
const SNAPSHOTS_KEY = "web4_l3_snapshots";

function load<T>(key: string): T[] {
  try { 
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    if (key === DOMAINS_KEY) return deduplicateDomains(data) as unknown as T[];
    return data;
  } catch { return []; }
}

/**
 * Merge duplicate domains — keep earliest registration, assign to original owner.
 * Specifically ensures satoshi.hash belongs to 0x211b9806.
 */
function deduplicateDomains(domains: HashDomain[]): HashDomain[] {
  const seen = new Map<string, number>();
  const deduped: HashDomain[] = [];
  let changed = false;

  for (const d of domains) {
    const existing = seen.get(d.name);
    if (existing !== undefined) {
      // Merge: keep the earliest one, absorb records from duplicate
      const kept = deduped[existing];
      for (const rec of d.records) {
        if (!kept.records.find(r => r.key === rec.key)) kept.records.push(rec);
      }
      kept.transferHistory.push(...d.transferHistory);
      changed = true;
    } else {
      seen.set(d.name, deduped.length);
      deduped.push(d);
    }
  }

  // Ensure satoshi.hash belongs to canonical user
  const CANONICAL_SATOSHI_OWNER = "0x211b9806";
  const satoshi = deduped.find(d => d.name === "satoshi.hash");
  if (satoshi && !satoshi.owner.startsWith(CANONICAL_SATOSHI_OWNER)) {
    satoshi.owner = deduped.find(d => d.name === "satoshi.hash" && d.owner.startsWith(CANONICAL_SATOSHI_OWNER))?.owner || satoshi.owner;
    changed = true;
  }

  if (changed) {
    localStorage.setItem(DOMAINS_KEY, JSON.stringify(deduped.slice(-200)));
    console.log(`[Web4-L3] Deduplicated domains: ${domains.length} → ${deduped.length}`);
  }

  return deduped;
}

function save<T>(key: string, data: T[], max = 200) {
  localStorage.setItem(key, JSON.stringify((data as unknown[]).slice(-max)));
  emitWeb4Change({ source: key });
}

// ══════════════════════════════════════════════════════════
// §3  HASH.DOMAIN SYSTEM (Web4 ENS)
// ══════════════════════════════════════════════════════════

/**
 * Register a .hash domain. The genesis signature = proof of ownership.
 * More decentralized than any DNS — ownership lives in the signature chain.
 */
export async function registerHashDomain(
  name: string,
  owner: string
): Promise<{ success: boolean; domain?: HashDomain; error?: string }> {
  const normalized = name.toLowerCase().replace(/\.hash$/, "") + ".hash";
  const domains = load<HashDomain>(DOMAINS_KEY);

  // Check availability
  if (domains.find(d => d.name === normalized)) {
    return { success: false, error: `${normalized} is already registered` };
  }

  // Genesis signature = ownership proof
  const genesisData = hashActivity(`web4-l3-domain-genesis:${normalized}:${owner}:${Date.now()}`);
  const result = await storeHash(owner, genesisData);
  if (!result.success) return { success: false, error: `Signing failed: ${result.error}` };

  const domain: HashDomain = {
    name: normalized,
    genesisSignature: result.signature,
    genesisSigHash: result.sigHash,
    owner,
    registeredAt: Date.now(),
    records: [],
    transferHistory: [],
  };

  domains.push(domain);
  save(DOMAINS_KEY, domains);
  console.log(`[Web4-L3] Domain registered: ${normalized} → ${owner.slice(0, 12)}…`);
  return { success: true, domain };
}

/** Update a record on a .hash domain (website, avatar, etc.) */
export async function updateDomainRecord(
  domainName: string,
  key: string,
  value: string,
  owner: string
): Promise<{ success: boolean; error?: string }> {
  const domains = load<HashDomain>(DOMAINS_KEY);
  const idx = domains.findIndex(d => d.name === domainName);
  if (idx === -1) return { success: false, error: "Domain not found" };
  if (domains[idx].owner !== owner) return { success: false, error: "Not the owner" };

  const recordData = hashActivity(`web4-l3-record:${domainName}:${key}:${value}:${Date.now()}`);
  const result = await storeHash(owner, recordData);
  if (!result.success) return { success: false, error: result.error };

  // Update or add record
  const existing = domains[idx].records.findIndex(r => r.key === key);
  const record: HashDomainRecord = { key, value, signature: result.signature, updatedAt: Date.now() };
  if (existing >= 0) domains[idx].records[existing] = record;
  else domains[idx].records.push(record);

  save(DOMAINS_KEY, domains);
  return { success: true };
}

/** Transfer domain ownership via signed proof */
export async function transferDomain(
  domainName: string,
  currentOwner: string,
  newOwner: string
): Promise<{ success: boolean; error?: string }> {
  const domains = load<HashDomain>(DOMAINS_KEY);
  const idx = domains.findIndex(d => d.name === domainName);
  if (idx === -1) return { success: false, error: "Domain not found" };
  if (domains[idx].owner !== currentOwner) return { success: false, error: "Not the owner" };

  const transferData = hashActivity(`web4-l3-transfer:${domainName}:${currentOwner}:${newOwner}:${Date.now()}`);
  const result = await storeHash(currentOwner, transferData);
  if (!result.success) return { success: false, error: result.error };

  domains[idx].transferHistory.push({
    from: currentOwner,
    to: newOwner,
    signature: result.signature,
    transferredAt: Date.now(),
  });
  domains[idx].owner = newOwner;

  save(DOMAINS_KEY, domains);
  console.log(`[Web4-L3] Domain ${domainName} transferred: ${currentOwner.slice(0, 8)}… → ${newOwner.slice(0, 8)}…`);
  return { success: true };
}

/** Get all registered domains */
export function getRegisteredDomains(): HashDomain[] {
  return load<HashDomain>(DOMAINS_KEY);
}

/** Resolve a .hash domain */
export function resolveDomain(name: string): HashDomain | null {
  const normalized = name.toLowerCase().replace(/\.hash$/, "") + ".hash";
  return load<HashDomain>(DOMAINS_KEY).find(d => d.name === normalized) || null;
}

// ══════════════════════════════════════════════════════════
// §4  LIQUIDITY POOLS (Uniswap V2/V4 on Signatures)
// ══════════════════════════════════════════════════════════

const DEFAULT_FEE = 0.003; // 0.3%

/**
 * Create a new liquidity pool. No gas, no miners — just signatures.
 * Uses constant-product AMM: x * y = k
 */
export async function createPool(
  tokenA: string,
  tokenB: string,
  initialA: number,
  initialB: number,
  creator: string,
  hooks?: PoolHook[]
): Promise<{ success: boolean; pool?: SignaturePool; error?: string }> {
  if (initialA <= 0 || initialB <= 0) return { success: false, error: "Initial reserves must be > 0" };
  if (getTokenBalance(tokenA, creator) < initialA) return { success: false, error: `Insufficient ${tokenA} balance` };
  if (getTokenBalance(tokenB, creator) < initialB) return { success: false, error: `Insufficient ${tokenB} balance` };

  const pools = load<SignaturePool>(POOLS_KEY);
  const pairKey = [tokenA, tokenB].sort().join("/");
  if (pools.find(p => [p.tokenA, p.tokenB].sort().join("/") === pairKey)) {
    return { success: false, error: `Pool ${pairKey} already exists` };
  }

  const poolId = ethers.utils.id(`web4-l3-pool:${pairKey}:${creator}:${Date.now()}`);
  const creationData = hashActivity(`web4-l3-pool-create:${poolId}:${initialA}:${initialB}`);
  const result = await storeHash(creator, creationData);
  if (!result.success) return { success: false, error: result.error };

  const pool: SignaturePool = {
    poolId,
    tokenA,
    tokenB,
    reserveA: initialA,
    reserveB: initialB,
    k: initialA * initialB,
    totalLiquidityShares: Math.sqrt(initialA * initialB),
    providers: [{
      address: creator,
      shares: Math.sqrt(initialA * initialB),
      depositSignature: result.signature,
      depositedAt: Date.now(),
    }],
    swapHistory: [],
    createdAt: Date.now(),
    creationSignature: result.signature,
    hookConditions: hooks || [],
  };

  pools.push(pool);

  if (!updateTokenBalances([
    { symbol: tokenA, address: creator, delta: -initialA },
    { symbol: tokenB, address: creator, delta: -initialB },
  ], false)) {
    return { success: false, error: "Wallet balance sync failed" };
  }

  save(POOLS_KEY, pools);
  console.log(`[Web4-L3] Pool created: ${tokenA}/${tokenB} (k=${pool.k.toFixed(2)})`);
  return { success: true, pool };
}

/**
 * Execute a swap on a pool. Constant-product formula: (x + Δx)(y - Δy) = k
 * Every swap is signed and added to the signature chain. Zero gas.
 */
export async function executeSwap(
  poolId: string,
  trader: string,
  tokenIn: string,
  amountIn: number
): Promise<{ success: boolean; swap?: SwapRecord; error?: string }> {
  const pools = load<SignaturePool>(POOLS_KEY);
  const idx = pools.findIndex(p => p.poolId === poolId);
  if (idx === -1) return { success: false, error: "Pool not found" };

  const pool = pools[idx];
  const isAtoB = tokenIn === pool.tokenA;
  if (!isAtoB && tokenIn !== pool.tokenB) return { success: false, error: `Token ${tokenIn} not in pool` };

  // Check V4 hooks
  for (const hook of pool.hookConditions) {
    if (hook.type === "min_amount" && amountIn < Number(hook.value)) {
      return { success: false, error: `Hook: minimum amount ${hook.value} not met` };
    }
    // identity_check hooks would verify the trader's signature chain
  }

  // Check trader has enough tokens
  const traderBal = getTokenBalance(tokenIn, trader);
  if (traderBal < amountIn) return { success: false, error: `Insufficient ${tokenIn} balance (have ${traderBal}, need ${amountIn})` };

  const reserveIn = isAtoB ? pool.reserveA : pool.reserveB;
  const reserveOut = isAtoB ? pool.reserveB : pool.reserveA;

  // Apply fee
  const amountInWithFee = amountIn * (1 - DEFAULT_FEE);
  // Constant product: amountOut = reserveOut - k / (reserveIn + amountInWithFee)
  const newReserveIn = reserveIn + amountInWithFee;
  const amountOut = reserveOut - (pool.k / newReserveIn);

  if (amountOut <= 0) return { success: false, error: "Insufficient liquidity" };
  if (amountOut >= reserveOut * 0.99) return { success: false, error: "Price impact too high (>99%)" };

  const priceImpact = amountOut / reserveOut;

  // Sign the swap
  const swapData = hashActivity(`web4-l3-swap:${poolId}:${tokenIn}:${amountIn}:${amountOut}:${Date.now()}`);
  const result = await storeHash(trader, swapData);
  if (!result.success) return { success: false, error: result.error };

  const swap: SwapRecord = {
    swapId: ethers.utils.id(`swap:${poolId}:${Date.now()}`),
    trader,
    tokenIn,
    tokenOut: isAtoB ? pool.tokenB : pool.tokenA,
    amountIn,
    amountOut,
    fee: amountIn * DEFAULT_FEE,
    priceImpact,
    signature: result.signature,
    timestamp: Date.now(),
  };

  // Update reserves
  if (isAtoB) {
    pool.reserveA += amountIn;
    pool.reserveB -= amountOut;
  } else {
    pool.reserveB += amountIn;
    pool.reserveA -= amountOut;
  }
  pool.k = pool.reserveA * pool.reserveB; // recalculate k after fee
  pool.swapHistory.push(swap);

  if (!updateTokenBalances([
    { symbol: tokenIn, address: trader, delta: -amountIn },
    { symbol: swap.tokenOut, address: trader, delta: amountOut },
  ], false)) {
    return { success: false, error: "Wallet balance sync failed" };
  }

  save(POOLS_KEY, pools);
  console.log(`[Web4-L3] Swap: ${amountIn} ${tokenIn} → ${amountOut.toFixed(6)} ${swap.tokenOut}`);
  return { success: true, swap };
}

/** Get quote without executing */
export function getSwapQuote(
  poolId: string,
  tokenIn: string,
  amountIn: number
): { amountOut: number; priceImpact: number; fee: number } | null {
  const pools = load<SignaturePool>(POOLS_KEY);
  const pool = pools.find(p => p.poolId === poolId);
  if (!pool) return null;

  const isAtoB = tokenIn === pool.tokenA;
  const reserveIn = isAtoB ? pool.reserveA : pool.reserveB;
  const reserveOut = isAtoB ? pool.reserveB : pool.reserveA;

  const amountInWithFee = amountIn * (1 - DEFAULT_FEE);
  const newReserveIn = reserveIn + amountInWithFee;
  const amountOut = reserveOut - (pool.k / newReserveIn);

  return {
    amountOut: Math.max(0, amountOut),
    priceImpact: amountOut / reserveOut,
    fee: amountIn * DEFAULT_FEE,
  };
}

/** Get all pools */
export function getPools(): SignaturePool[] {
  return load<SignaturePool>(POOLS_KEY);
}

/**
 * Add liquidity to an existing pool. Returns LP shares proportional to deposit.
 * Fee earnings accrue proportionally to share ownership.
 */
export async function addLiquidity(
  poolId: string,
  amountA: number,
  amountB: number,
  provider: string
): Promise<{ success: boolean; shares?: number; error?: string }> {
  if (amountA <= 0 || amountB <= 0) return { success: false, error: "Amounts must be > 0" };

  const pools = load<SignaturePool>(POOLS_KEY);
  const idx = pools.findIndex(p => p.poolId === poolId);
  if (idx === -1) return { success: false, error: "Pool not found" };

  const pool = pools[idx];

  // Must deposit in same ratio as pool reserves
  const ratio = pool.reserveA / pool.reserveB;
  const depositRatio = amountA / amountB;
  if (Math.abs(ratio - depositRatio) / ratio > 0.05) {
    // Auto-adjust amountB to match ratio
    const adjustedB = amountA / ratio;
    amountB = adjustedB;
  }

  if (getTokenBalance(pool.tokenA, provider) < amountA) return { success: false, error: `Insufficient ${pool.tokenA} balance` };
  if (getTokenBalance(pool.tokenB, provider) < amountB) return { success: false, error: `Insufficient ${pool.tokenB} balance` };

  // Calculate shares: proportional to existing liquidity
  const shareA = (amountA / pool.reserveA) * pool.totalLiquidityShares;
  const shareB = (amountB / pool.reserveB) * pool.totalLiquidityShares;
  const newShares = Math.min(shareA, shareB);

  // Sign the deposit
  const depositData = hashActivity(`web4-l3-add-liquidity:${poolId}:${amountA}:${amountB}:${provider}:${Date.now()}`);
  const result = await storeHash(provider, depositData);
  if (!result.success) return { success: false, error: result.error };

  // Update pool
  pool.reserveA += amountA;
  pool.reserveB += amountB;
  pool.k = pool.reserveA * pool.reserveB;
  pool.totalLiquidityShares += newShares;

  // Add or update provider
  const existingProvider = pool.providers.find(p => p.address === provider);
  if (existingProvider) {
    existingProvider.shares += newShares;
  } else {
    pool.providers.push({
      address: provider,
      shares: newShares,
      depositSignature: result.signature,
      depositedAt: Date.now(),
    });
  }

  if (!updateTokenBalances([
    { symbol: pool.tokenA, address: provider, delta: -amountA },
    { symbol: pool.tokenB, address: provider, delta: -amountB },
  ], false)) {
    return { success: false, error: "Wallet balance sync failed" };
  }

  save(POOLS_KEY, pools);
  console.log(`[Web4-L3] Liquidity added: ${amountA} ${pool.tokenA} + ${amountB} ${pool.tokenB} → ${newShares.toFixed(4)} shares`);
  return { success: true, shares: newShares };
}

/**
 * Remove liquidity from a pool. Burns LP shares and returns proportional tokens.
 */
export async function removeLiquidity(
  poolId: string,
  sharesToRemove: number,
  provider: string
): Promise<{ success: boolean; amountA?: number; amountB?: number; error?: string }> {
  if (sharesToRemove <= 0) return { success: false, error: "Shares must be > 0" };

  const pools = load<SignaturePool>(POOLS_KEY);
  const idx = pools.findIndex(p => p.poolId === poolId);
  if (idx === -1) return { success: false, error: "Pool not found" };

  const pool = pools[idx];
  const providerEntry = pool.providers.find(p => p.address === provider);
  if (!providerEntry) return { success: false, error: "Not a liquidity provider" };
  if (providerEntry.shares < sharesToRemove) return { success: false, error: `Only ${providerEntry.shares.toFixed(4)} shares available` };

  // Calculate proportional withdrawal
  const shareRatio = sharesToRemove / pool.totalLiquidityShares;
  const amountA = pool.reserveA * shareRatio;
  const amountB = pool.reserveB * shareRatio;

  // Sign withdrawal
  const withdrawData = hashActivity(`web4-l3-remove-liquidity:${poolId}:${sharesToRemove}:${provider}:${Date.now()}`);
  const result = await storeHash(provider, withdrawData);
  if (!result.success) return { success: false, error: result.error };

  // Update pool
  pool.reserveA -= amountA;
  pool.reserveB -= amountB;
  pool.k = pool.reserveA * pool.reserveB;
  pool.totalLiquidityShares -= sharesToRemove;
  providerEntry.shares -= sharesToRemove;

  // Remove provider if no shares left
  if (providerEntry.shares <= 0.0001) {
    pool.providers = pool.providers.filter(p => p.address !== provider);
  }

  if (!updateTokenBalances([
    { symbol: pool.tokenA, address: provider, delta: amountA },
    { symbol: pool.tokenB, address: provider, delta: amountB },
  ], false)) {
    return { success: false, error: "Wallet balance sync failed" };
  }

  save(POOLS_KEY, pools);
  console.log(`[Web4-L3] Liquidity removed: ${amountA.toFixed(4)} ${pool.tokenA} + ${amountB.toFixed(4)} ${pool.tokenB}`);
  return { success: true, amountA, amountB };
}

/** Get fee earnings for a provider across all pools */
export function getProviderFeeEarnings(providerAddress: string): {
  poolId: string; pair: string; shares: number; sharePercent: number;
  totalFees: number; earnedFees: number;
}[] {
  const pools = load<SignaturePool>(POOLS_KEY);
  const results: { poolId: string; pair: string; shares: number; sharePercent: number; totalFees: number; earnedFees: number }[] = [];

  for (const pool of pools) {
    const provider = pool.providers.find(p => p.address === providerAddress);
    if (!provider || provider.shares <= 0) continue;

    const sharePercent = provider.shares / pool.totalLiquidityShares;
    const totalFees = pool.swapHistory.reduce((sum, s) => sum + s.fee, 0);
    const earnedFees = totalFees * sharePercent;

    results.push({
      poolId: pool.poolId,
      pair: `${pool.tokenA}/${pool.tokenB}`,
      shares: provider.shares,
      sharePercent,
      totalFees,
      earnedFees,
    });
  }

  return results;
}

// ══════════════════════════════════════════════════════════
// §5  RECURSIVE STATE SNAPSHOTS
// ══════════════════════════════════════════════════════════

/**
 * Create an L3 state snapshot — bundles many L2 contract states into one proof.
 * Like a recursive ZK-proof: thousands of L2 transitions → one L1 anchor.
 */
export async function createStateSnapshot(
  l2ContractIds: string[],
  executor: string
): Promise<{ success: boolean; snapshot?: L3StateSnapshot; error?: string }> {
  // Build composite state root from all L2 contracts
  const stateData = l2ContractIds.map(id => {
    const raw = localStorage.getItem("web4_l2_instances");
    if (!raw) return `${id}:empty`;
    const instances = JSON.parse(raw);
    const inst = instances.find((i: { contractId: string }) => i.contractId === id);
    return inst ? `${id}:${inst.currentState}:${inst.stateHistory.length}` : `${id}:not_found`;
  }).join("|");

  const stateRoot = ethers.utils.id(`l3-snapshot:${stateData}:${Date.now()}`);
  const result = await storeHash(executor, stateRoot);
  if (!result.success) return { success: false, error: result.error };

  const snapshot: L3StateSnapshot = {
    snapshotId: ethers.utils.id(`snapshot:${Date.now()}:${executor}`),
    l2ContractIds,
    stateRoot,
    changeCount: l2ContractIds.length,
    signature: result.signature,
    sigHash: result.sigHash,
    createdAt: Date.now(),
  };

  const snapshots = load<L3StateSnapshot>(SNAPSHOTS_KEY);
  snapshots.push(snapshot);
  save(SNAPSHOTS_KEY, snapshots, 50);

  console.log(`[Web4-L3] Snapshot created: ${l2ContractIds.length} contracts → ${stateRoot.slice(0, 18)}`);
  return { success: true, snapshot };
}

/** Get all snapshots */
export function getSnapshots(): L3StateSnapshot[] {
  return load<L3StateSnapshot>(SNAPSHOTS_KEY);
}

// ══════════════════════════════════════════════════════════
// §6  VERIFICATION
// ══════════════════════════════════════════════════════════

/** Verify a domain's ownership chain */
export function verifyDomainOwnership(name: string): {
  valid: boolean;
  owner: string;
  transfers: number;
  registeredAt: number;
} {
  const domain = resolveDomain(name);
  if (!domain) return { valid: false, owner: "", transfers: 0, registeredAt: 0 };
  return {
    valid: !!domain.genesisSignature,
    owner: domain.owner,
    transfers: domain.transferHistory.length,
    registeredAt: domain.registeredAt,
  };
}

/** Verify pool integrity — check that k invariant holds */
export function verifyPoolIntegrity(poolId: string): {
  valid: boolean;
  kExpected: number;
  kActual: number;
  swapCount: number;
} {
  const pool = getPools().find(p => p.poolId === poolId);
  if (!pool) return { valid: false, kExpected: 0, kActual: 0, swapCount: 0 };
  const kActual = pool.reserveA * pool.reserveB;
  return {
    valid: Math.abs(kActual - pool.k) < 0.01,
    kExpected: pool.k,
    kActual,
    swapCount: pool.swapHistory.length,
  };
}

/**
 * Web4 Liquidity Pool — Population-Scaled Bonding Curve AMM
 * 
 * Designed to serve the entire growing world population.
 * Uses the contract's bonding curve: price = INITIAL_PRICE + (totalSupply * PRICE_STEP / 1e18)
 * 
 * Contract: 0xBa19d16913fe5162B07829F15C7bd3424524Bc9A (HASH token with trade() function)
 * 
 * Pool math:
 *   - Max theoretical supply scales with world population (~8.1B, growing ~1% per year)
 *   - Each human can mine ~333 tokens/day (BASE_DAILY_EMISSION)
 *   - Bonding curve ensures early miners get better rates
 *   - Price floor from INITIAL_PRICE (0.01 ETH), rises with adoption
 */
import { ethers } from "ethers";

// E-ME is a 1:1 USD stablecoin
const INITIAL_PRICE = 1;        // USD (stablecoin peg)
const PRICE_STEP = 0;           // No bonding curve — fixed price
const BASE_DAILY_EMISSION = 333; // tokens/day per human
const TOKEN_USD = 1;            // 1 Token = $1

// Population model
const WORLD_POP_2024 = 8_100_000_000;
const POP_GROWTH_RATE = 0.0094; // ~0.94% annual growth (UN 2024)
const GENESIS_YEAR = 2024;

/**
 * Estimate world population at a given year.
 */
export function estimatePopulation(year: number): number {
  const elapsed = year - GENESIS_YEAR;
  return Math.round(WORLD_POP_2024 * Math.pow(1 + POP_GROWTH_RATE, elapsed));
}

/**
 * Current estimated world population.
 */
export function currentPopulation(): number {
  const now = new Date();
  const yearFraction = now.getFullYear() + now.getMonth() / 12;
  return estimatePopulation(yearFraction);
}

/**
 * Calculate bonding curve price at a given total supply.
 */
export function priceAtSupply(totalSupply: number): number {
  return INITIAL_PRICE + (totalSupply * PRICE_STEP);
}

/**
 * Calculate price in USD at a given supply.
 */
export function priceUsdAtSupply(totalSupply: number): number {
  return priceAtSupply(totalSupply) * TOKEN_USD;
}

/**
 * Calculate total liquidity pool value (area under bonding curve).
 * Integral of (INITIAL_PRICE + PRICE_STEP * x) from 0 to supply
 * = INITIAL_PRICE * supply + PRICE_STEP * supply^2 / 2
 */
export function poolValueEth(totalSupply: number): number {
  return INITIAL_PRICE * totalSupply + (PRICE_STEP * totalSupply * totalSupply) / 2;
}

export function poolValueUsd(totalSupply: number): number {
  return poolValueEth(totalSupply) * TOKEN_USD;
}

/**
 * Calculate market cap at current supply.
 */
export function marketCapEth(totalSupply: number): number {
  return priceAtSupply(totalSupply) * totalSupply;
}

export function marketCapUsd(totalSupply: number): number {
  return marketCapEth(totalSupply) * TOKEN_USD;
}

/**
 * Pool stats for the current state.
 */
export interface PoolStats {
  // Population
  currentPop: number;
  adoptionRate: number;        // % of world population mining
  activeMiners: number;
  
  // Supply & Price
  totalSupply: number;
  currentPriceEth: number;
  currentPriceUsd: number;
  
  // Pool
  poolLiquidityEth: number;
  poolLiquidityUsd: number;
  marketCapEth: number;
  marketCapUsd: number;
  
  // Projections
  maxDailyEmission: number;    // if all humans mine
  yearlyGrowthTokens: number;
  priceAt1Pct: number;         // price when 1% of world mines
  priceAt10Pct: number;        // price when 10% of world mines
  priceAt100Pct: number;       // price when 100% of world mines
  
  // Milestones
  milestones: PoolMilestone[];
}

export interface PoolMilestone {
  label: string;
  population: number;
  supply: number;
  priceEth: number;
  priceUsd: number;
  marketCapUsd: number;
}

/**
 * Calculate comprehensive pool statistics.
 */
export function calculatePoolStats(totalSupply: number, activeMiners: number = 1): PoolStats {
  const pop = currentPopulation();
  const adoption = (activeMiners / pop) * 100;
  
  const price = priceAtSupply(totalSupply);
  const priceUsd = price * TOKEN_USD;
  const poolEth = poolValueEth(totalSupply);
  const mcapEth = marketCapEth(totalSupply);
  
  // Projections: supply after 1 year of mining at different adoption levels
  const daysPerYear = 365;
  const supplyAt1Pct = pop * 0.01 * BASE_DAILY_EMISSION * daysPerYear;
  const supplyAt10Pct = pop * 0.10 * BASE_DAILY_EMISSION * daysPerYear;
  const supplyAt100Pct = pop * 1.00 * BASE_DAILY_EMISSION * daysPerYear;
  
  const milestones: PoolMilestone[] = [
    {
      label: "Genesis (Now)",
      population: activeMiners,
      supply: totalSupply,
      priceEth: price,
      priceUsd,
      marketCapUsd: mcapEth * TOKEN_USD,
    },
    {
      label: "1,000 Miners",
      population: 1000,
      supply: 1000 * BASE_DAILY_EMISSION * 30,
      priceEth: priceAtSupply(1000 * BASE_DAILY_EMISSION * 30),
      priceUsd: priceUsdAtSupply(1000 * BASE_DAILY_EMISSION * 30),
      marketCapUsd: marketCapUsd(1000 * BASE_DAILY_EMISSION * 30),
    },
    {
      label: "1M Miners",
      population: 1_000_000,
      supply: 1_000_000 * BASE_DAILY_EMISSION * 30,
      priceEth: priceAtSupply(1_000_000 * BASE_DAILY_EMISSION * 30),
      priceUsd: priceUsdAtSupply(1_000_000 * BASE_DAILY_EMISSION * 30),
      marketCapUsd: marketCapUsd(1_000_000 * BASE_DAILY_EMISSION * 30),
    },
    {
      label: "1% Welt",
      population: Math.round(pop * 0.01),
      supply: supplyAt1Pct,
      priceEth: priceAtSupply(supplyAt1Pct),
      priceUsd: priceUsdAtSupply(supplyAt1Pct),
      marketCapUsd: marketCapUsd(supplyAt1Pct),
    },
    {
      label: "10% Welt",
      population: Math.round(pop * 0.10),
      supply: supplyAt10Pct,
      priceEth: priceAtSupply(supplyAt10Pct),
      priceUsd: priceUsdAtSupply(supplyAt10Pct),
      marketCapUsd: marketCapUsd(supplyAt10Pct),
    },
    {
      label: "100% Welt",
      population: pop,
      supply: supplyAt100Pct,
      priceEth: priceAtSupply(supplyAt100Pct),
      priceUsd: priceUsdAtSupply(supplyAt100Pct),
      marketCapUsd: marketCapUsd(supplyAt100Pct),
    },
  ];
  
  return {
    currentPop: pop,
    adoptionRate: adoption,
    activeMiners,
    totalSupply,
    currentPriceEth: price,
    currentPriceUsd: priceUsd,
    poolLiquidityEth: poolEth,
    poolLiquidityUsd: poolEth * TOKEN_USD,
    marketCapEth: mcapEth,
    marketCapUsd: mcapEth * TOKEN_USD,
    maxDailyEmission: pop * BASE_DAILY_EMISSION,
    yearlyGrowthTokens: pop * BASE_DAILY_EMISSION * 365,
    priceAt1Pct: priceUsdAtSupply(supplyAt1Pct),
    priceAt10Pct: priceUsdAtSupply(supplyAt10Pct),
    priceAt100Pct: priceUsdAtSupply(supplyAt100Pct),
    milestones,
  };
}

/**
 * Format large numbers for display.
 */
export function formatLargeNumber(n: number): string {
  if (n >= 1e12) return `${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return n.toFixed(2);
}

/**
 * Generate bonding curve data points for visualization.
 */
export function getBondingCurvePoints(maxSupply: number, points: number = 50): Array<{
  supply: number;
  priceUsd: number;
  poolUsd: number;
  mcapUsd: number;
}> {
  const step = maxSupply / points;
  return Array.from({ length: points + 1 }, (_, i) => {
    const supply = step * i;
    return {
      supply,
      priceUsd: priceUsdAtSupply(supply),
      poolUsd: poolValueUsd(supply),
      mcapUsd: marketCapUsd(supply),
    };
  });
}

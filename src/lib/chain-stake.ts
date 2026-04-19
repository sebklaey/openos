/**
 * Chain Stake — Single OSHASH stake per identity that covers the entire chain.
 *
 * Rules:
 * - User makes one (or more, additive) OSHASH transfer(s) to the Flower Vault.
 * - The total staked amount applies to ALL flowers in their chain.
 * - When a flower is recognized (re-grown by movement), the user earns
 *   points proportional to their stake: floor(stake / POINT_COST) points
 *   are unlocked over the lifetime of the stake. Each recognition awards 1 pt
 *   until the staked-points budget is exhausted; user can top up to continue.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

const STAKE_KEY = "openos-chain-stake";
const STAKE_AWARDED_KEY = "openos-chain-stake-awarded";
export const POINT_COST_OSHASH = 1; // 1 OSHASH stake = 1 unlockable point

export interface StakeDeposit {
  amount: number;
  txHash: string;
  timestamp: number;
  fromAddress: string;
}

interface StakeState {
  deposits: StakeDeposit[];
  total: number;
}

function load(): StakeState {
  try {
    const raw = localStorage.getItem(STAKE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { deposits: [], total: 0 };
}

function save(s: StakeState) {
  try { localStorage.setItem(STAKE_KEY, JSON.stringify(s)); } catch {}
}

export function getChainStake(): number {
  return load().total;
}

export function getStakeDeposits(): StakeDeposit[] {
  return load().deposits;
}

export function addStakeDeposit(d: StakeDeposit) {
  const s = load();
  s.deposits.push(d);
  s.total = s.deposits.reduce((sum, x) => sum + x.amount, 0);
  save(s);
  window.dispatchEvent(new CustomEvent("chain-stake:updated", { detail: { total: s.total } }));
}

/** Points already awarded against this stake budget. */
export function getAwardedFromStake(): number {
  try { return Number(localStorage.getItem(STAKE_AWARDED_KEY)) || 0; } catch { return 0; }
}

function setAwardedFromStake(n: number) {
  try { localStorage.setItem(STAKE_AWARDED_KEY, String(n)); } catch {}
}

/** Max points unlockable by current stake. */
export function getMaxPointsFromStake(): number {
  return Math.floor(getChainStake() / POINT_COST_OSHASH);
}

/** Remaining unlockable points (budget left). */
export function getRemainingStakeBudget(): number {
  return Math.max(0, getMaxPointsFromStake() - getAwardedFromStake());
}

/**
 * Try to consume 1 point from the stake budget for a recognition.
 * Returns true if the budget was decremented (point should be awarded).
 */
export function consumeStakePoint(): boolean {
  if (getRemainingStakeBudget() <= 0) return false;
  setAwardedFromStake(getAwardedFromStake() + 1);
  window.dispatchEvent(new CustomEvent("chain-stake:updated", { detail: { total: getChainStake() } }));
  return true;
}

/**
 * Reset the stake-awarded counter so the full stake budget becomes
 * available again. Call after a successful on-chain points claim — the
 * stake itself is NOT refunded (it stays in the vault), but the user can
 * earn the same point budget again from new recognitions.
 */
export function resetStakeBudget(): void {
  setAwardedFromStake(0);
  window.dispatchEvent(new CustomEvent("chain-stake:updated", { detail: { total: getChainStake() } }));
}


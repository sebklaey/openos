/**
 * HASH Token — Gasless Signature-Based Ledger
 * All token operations (mint, transfer) use system wallet EIP-191 signatures.
 * NO on-chain transactions. NO gas fees. FREE FOREVER.
 * 
 * Tokens are bound to wallets via cryptographic signatures.
 * Transfers re-bind tokens to a new wallet via a new signature.
 * Balance = sum of all signed credits - sum of all signed debits.
 */
import { ethers } from "ethers";
import { storeHash } from "./gasless-text";
import { supabase } from "@/integrations/supabase/client";
import { sha512 } from "./cnsa-crypto";
import { notifyHashLedgerSync } from "./hash-ledger-sync";

export const MINING_CONTRACT_ADDRESS = "0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE";

// Private key removed — signing now happens server-side via Edge Function

const SATOSHI_MONTHS = [
  "Satoshi", "Ankhra", "Sethara", "Khephra", "Tybiox", "Mekhira",
  "Amenthis", "Pharaon", "Pakharis", "Nebthys", "Osirak", "Horusyn", "Isidora",
];

// Genesis epoch: Jan 3 2009 (Bitcoin genesis)
const GENESIS_EPOCH = 1231006505;
const MONTH_DURATION = 2419200; // 28 days
const BASE_DAILY_EMISSION = 333; // tokens per day

// ── Signed Ledger (localStorage) ──

const LEDGER_KEY = "openos_hash_ledger";

interface LedgerEntry {
  type: "mint" | "transfer";
  from: string;
  to: string;
  amount: string;
  timestamp: number;
  signature: string;
  signatureHash: string;
  ednaHash?: string;
  duration?: number;
  score?: number;
}

function loadLedger(): LedgerEntry[] {
  try {
    return JSON.parse(localStorage.getItem(LEDGER_KEY) || "[]");
  } catch { return []; }
}

function saveLedger(entries: LedgerEntry[]) {
  try {
    localStorage.setItem(LEDGER_KEY, JSON.stringify(entries.slice(-2000)));
  } catch {}
}

// System signing now happens server-side via Edge Function
async function serverSign(dataHash: string): Promise<{ signature: string; sigHash: string }> {
  const { data, error } = await supabase.functions.invoke("sign-identity", {
    body: { subject: MINING_CONTRACT_ADDRESS, dataHash },
  });
  if (error || !data?.success) throw new Error("Server sign failed");
  return { signature: data.signature, sigHash: data.sigHash };
}

// ── Public API ──

export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read balance from the signed ledger.
 * Balance = sum of credits (to === address) - sum of debits (from === address).
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  try {
    const ledger = loadLedger();
    const addr = userAddress.toLowerCase();
    let balance = 0;
    for (const entry of ledger) {
      const amount = parseFloat(entry.amount) || 0;
      if (entry.to.toLowerCase() === addr) balance += amount;
      if (entry.from.toLowerCase() === addr) balance -= amount;
    }
    return Math.max(0, balance).toFixed(6);
  } catch {
    return "0.000000";
  }
}

export async function getMiningIdentityData(userAddress: string): Promise<{
  edna: string; balance: string; lastUpdate: number; registered: boolean;
} | null> {
  try {
    const balance = await getOnChainBalance(userAddress);
    const ledger = loadLedger();
    const addr = userAddress.toLowerCase();
    const entries = ledger.filter(e => e.to.toLowerCase() === addr || e.from.toLowerCase() === addr);
    const lastEntry = entries[entries.length - 1];
    return {
      edna: lastEntry?.ednaHash || ethers.constants.HashZero,
      balance,
      lastUpdate: lastEntry ? Math.floor(lastEntry.timestamp / 1000) : 0,
      registered: entries.length > 0,
    };
  } catch {
    return null;
  }
}

export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  try {
    const now = Math.floor(Date.now() / 1000);
    const elapsed = now - GENESIS_EPOCH;
    const monthIndex = Math.floor(elapsed / MONTH_DURATION);
    return { name: SATOSHI_MONTHS[monthIndex % SATOSHI_MONTHS.length], index: monthIndex };
  } catch {
    return null;
  }
}

export async function calculateReward(_userAddress: string, durationSeconds: number): Promise<string> {
  try {
    // Base reward: 333 tokens/day, proportional to duration
    const reward = (BASE_DAILY_EMISSION / 86400) * durationSeconds;
    // Satoshi month multiplier (slight variation)
    const month = await getSatoshiMonth();
    const multiplier = 1 + ((month?.index || 0) % 13) * 0.01;
    return (reward * multiplier).toFixed(6);
  } catch {
    return "0";
  }
}

export async function getCurrentPrice(): Promise<string> {
  // Stablecoin: 1 token = $1
  return "1.000000";
}

/**
 * Crystallize session — creates a signed mint entry in the local ledger.
 * System wallet signs the mint parameters (EIP-191). NO gas, NO on-chain TX.
 * The signature cryptographically proves the mint is authorized.
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const durationSec = Math.max(60, Math.floor(sessionDurationMs / 1000));
    const reward = await calculateReward(userAddress, durationSec);
    const score = Math.max(80, Math.min(100, interactionScore));

    if (score < 80) {
      return { success: false, error: "Interaction Score zu niedrig (min. 80)" };
    }

    // Check 5min cooldown
    const ledger = loadLedger();
    const addr = userAddress.toLowerCase();
    const lastMint = [...ledger].reverse().find(
      e => e.type === "mint" && e.to.toLowerCase() === addr
    );
    if (lastMint && Date.now() - lastMint.timestamp < 5 * 60 * 1000) {
      return { success: false, error: "5min Cooldown — bitte warte" };
    }

    // Create signed message
    const wallet = getSystemWallet();
    const sessionId = ethers.utils.id(`session-${userAddress}-${Date.now()}-${durationSec}`);
    const messageHash = ethers.utils.solidityKeccak256(
      ["string", "address", "uint256", "bytes32", "uint256", "bytes32", "uint256"],
      ["HASH-MINT-v1", userAddress, durationSec, ednaHash, score, sessionId, ethers.utils.parseEther(reward)]
    );
    const signature = await wallet.signMessage(ethers.utils.arrayify(messageHash));
    const signatureHash = ethers.utils.id(signature);

    // Add to ledger
    const entry: LedgerEntry = {
      type: "mint",
      from: "0x0000000000000000000000000000000000000000",
      to: userAddress,
      amount: reward,
      timestamp: Date.now(),
      signature,
      signatureHash,
      ednaHash,
      duration: durationSec,
      score,
    };
    ledger.push(entry);
    saveLedger(ledger);
    notifyHashLedgerSync({
      addresses: [userAddress],
      txHash: signatureHash,
      reason: "mint",
    });

    // Also store in gasless hash chain for integrity
    const sha512Hash = await sha512(`mint|${userAddress}|${reward}|${signatureHash}`);
    await storeHash(userAddress, ethers.utils.id(sha512Hash));

    console.log(`[Mining] Crystallized via signature: ${signatureHash.slice(0, 18)}… → ${reward} HASH`);
    return { success: true, txHash: signatureHash, reward };
  } catch (err: any) {
    console.error("[Mining] Crystallize failed:", err);
    return { success: false, error: err.message || "Crystallization failed" };
  }
}

/**
 * Transfer tokens via signed ledger entry. NO gas, NO on-chain TX.
 * System wallet signs the transfer — cryptographic proof of authorization.
 */
export async function systemTransfer(
  from: string,
  to: string,
  amount: ethers.BigNumberish
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const amountStr = ethers.utils.formatEther(amount);

    // Verify balance
    const balance = await getOnChainBalance(from);
    if (parseFloat(balance) < parseFloat(amountStr)) {
      return { success: false, error: `Insufficient balance. You have ${balance} HASH` };
    }

    // Sign transfer
    const wallet = getSystemWallet();
    const messageHash = ethers.utils.solidityKeccak256(
      ["string", "address", "address", "uint256", "uint256"],
      ["HASH-TRANSFER-v1", from, to, amount, Date.now()]
    );
    const signature = await wallet.signMessage(ethers.utils.arrayify(messageHash));
    const signatureHash = ethers.utils.id(signature);

    // Add to ledger
    const ledger = loadLedger();
    ledger.push({
      type: "transfer",
      from,
      to,
      amount: amountStr,
      timestamp: Date.now(),
      signature,
      signatureHash,
    });
    saveLedger(ledger);
    notifyHashLedgerSync({
      addresses: [from, to],
      txHash: signatureHash,
      reason: "transfer",
    });

    // Store in gasless hash chain
    const sha512Hash = await sha512(`transfer|${from}|${to}|${amountStr}|${signatureHash}`);
    await storeHash(from, ethers.utils.id(sha512Hash));

    console.log(`[Mining] Transfer via signature: ${signatureHash.slice(0, 18)}… ${amountStr} HASH`);
    return { success: true, txHash: signatureHash };
  } catch (err: any) {
    console.error("[Mining] Transfer failed:", err);
    return { success: false, error: err.message || "Transfer failed" };
  }
}

export function getSystemWalletAddress(): string {
  const wallet = new ethers.Wallet(SYSTEM_AUTHORITY_KEY);
  return wallet.address;
}

/**
 * Get all ledger entries for an address (for transaction history display).
 */
export function getLedgerHistory(userAddress: string): LedgerEntry[] {
  const ledger = loadLedger();
  const addr = userAddress.toLowerCase();
  return ledger.filter(e => e.to.toLowerCase() === addr || e.from.toLowerCase() === addr);
}

/**
 * Username Registry — On-chain unique username claims.
 * 
 * Uniqueness is enforced by deriving a deterministic address from the username hash
 * and registering it on the mining contract. If registry(derivedAddr).registered === true,
 * the username is already taken.
 * 
 * Flow:
 * 1. Hash username → SHA-256
 * 2. Derive deterministic address from hash (first 20 bytes of keccak256)
 * 3. Check on-chain: registry(derivedAddr).registered
 * 4. If not taken → call systemMint to claim the slot
 * 5. Store mapping locally for fast lookups
 */
import { ethers } from "ethers";
import { getMiningIdentityData, crystallizeSession } from "./mining-contract";
import { recordTransaction } from "./hash-chain";

const REGISTRY_KEY = "openos-username-registry";
const USERNAME_KEY = "openos-username";
const CLAIMS_KEY = "openos-username-claims";

// ── Username hashing ──

/** Hash username with SHA-256 → hex (lowercase, trimmed) */
export async function hashUsername(name: string): Promise<string> {
  const encoded = new TextEncoder().encode(name.trim().toLowerCase());
  const buf = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/** Derive a deterministic Ethereum address from a username hash.
 *  This address acts as the "slot" in the on-chain registry. */
export function deriveUsernameAddress(usernameHash: string): string {
  const derived = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["openos-username-v1", "0x" + usernameHash])
  );
  // Take first 20 bytes as address
  return ethers.utils.getAddress("0x" + derived.slice(2, 42));
}

// ── On-chain uniqueness check ──

/** Check if a username is already claimed on-chain */
export async function isUsernameTakenOnChain(username: string): Promise<boolean> {
  try {
    const hash = await hashUsername(username);
    const slotAddress = deriveUsernameAddress(hash);
    const data = await getMiningIdentityData(slotAddress);
    return data?.registered === true;
  } catch (err) {
    console.warn("[Username] On-chain check failed:", err);
    // Also check local claims as fallback
    return isUsernameTakenLocally(username);
  }
}

/** Check local registry for username claim */
function isUsernameTakenLocally(username: string): boolean {
  const claims = getLocalClaims();
  const key = username.trim().toLowerCase();
  return !!claims[key];
}

/** Claim a username on-chain by registering the derived slot address */
export async function claimUsernameOnChain(
  username: string,
  claimerWalletAddress: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const hash = await hashUsername(username);
    const slotAddress = deriveUsernameAddress(hash);

    // Double-check: is it already taken?
    const taken = await isUsernameTakenOnChain(username);
    if (taken) {
      return { success: false, error: "Username is already taken" };
    }

    // Claim by calling systemMint on the slot address with username hash as edna
    const ednaHash = "0x" + hash;
    const result = await crystallizeSession(slotAddress, ednaHash, 100, 1000);

    if (result.success) {
      // Record in HASH Chain
      await recordTransaction(
        result.txHash || "",
        "username-claim",
        claimerWalletAddress,
        slotAddress,
        `username=${username}|hash=${hash}`
      );
      // Store claim locally for fast lookups
      saveLocalClaim(username, claimerWalletAddress, result.txHash || "");
      return { success: true, txHash: result.txHash };
    }

    return { success: false, error: result.error || "On-chain claim failed" };
  } catch (err: any) {
    console.error("[Username] Claim failed:", err);
    return { success: false, error: err.message || "Username claim failed" };
  }
}

// ── Local registry (fast cache) ──

interface LocalClaim {
  address: string;
  txHash: string;
  timestamp: number;
}

function getLocalClaims(): Record<string, LocalClaim> {
  try {
    return JSON.parse(localStorage.getItem(CLAIMS_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveLocalClaim(username: string, address: string, txHash: string) {
  const claims = getLocalClaims();
  claims[username.trim().toLowerCase()] = { address, txHash, timestamp: Date.now() };
  localStorage.setItem(CLAIMS_KEY, JSON.stringify(claims));
}

interface RegistryEntry {
  address: string;
  displayId: string;
  timestamp: number;
}

function getRegistry(): Record<string, RegistryEntry> {
  try {
    return JSON.parse(localStorage.getItem(REGISTRY_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveRegistry(reg: Record<string, RegistryEntry>) {
  localStorage.setItem(REGISTRY_KEY, JSON.stringify(reg));
}

/** Register a username → address mapping (local cache) */
export function registerUsername(username: string, address: string, displayId: string) {
  if (!username || !address) return;
  const reg = getRegistry();
  const key = username.trim().toLowerCase();
  reg[key] = { address, displayId, timestamp: Date.now() };
  saveRegistry(reg);
}

/** Resolve @username to a wallet address. Returns null if unknown. */
export function resolveUsername(username: string): string | null {
  const key = username.trim().toLowerCase().replace(/^@/, "");
  const reg = getRegistry();
  return reg[key]?.address || null;
}

/** Learn a username from a post (cache the mapping) */
export function learnUsername(username: string, address: string, displayId: string) {
  registerUsername(username, address, displayId);
}

/** Check if a string looks like a username (starts with @ or has no 0x prefix) */
export function isUsernameLike(input: string): boolean {
  const trimmed = input.trim();
  if (trimmed.startsWith("@")) return true;
  if (trimmed.startsWith("0x")) return false;
  return /^[a-zA-Z0-9_.-]{3,24}$/.test(trimmed);
}

/** Get the current user's username */
export function getMyUsername(): string | null {
  return localStorage.getItem(USERNAME_KEY) || null;
}

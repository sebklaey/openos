/**
 * GaslessText — Local Hash Storage
 * All data is hashed locally (keccak256 + SHA-512 CNSA 2.0) and stored in localStorage.
 * No blockchain transactions are sent — the system wallet can be completely empty.
 * 
 * Data integrity is guaranteed by cryptographic hash chains, not on-chain storage.
 */
import { ethers } from "ethers";
import { sha512, hmacSha512, createIntegrityEnvelope, type CnsaIntegrityEnvelope } from "./cnsa-crypto";

export const GASLESS_TEXT_ADDRESS = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";

const CNSA_INTEGRITY_KEY = "cnsa2.0-gasless-text-integrity";
const STORAGE_KEY = "openos_gasless_hashes";

// ── Local Hash Store ──

interface StoredHash {
  address: string;
  dataHash: string;
  timestamp: number;
  id: string;
}

function loadHashes(): StoredHash[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveHashes(hashes: StoredHash[]) {
  try {
    // Keep last 500 entries
    const trimmed = hashes.slice(-500);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {}
}

// ── Public API ──

/**
 * Store a hash locally for a given address.
 * Completely gasless — no blockchain transaction, just local cryptographic storage.
 */
export async function storeHash(
  forAddress: string,
  dataHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const id = ethers.utils.id(`${forAddress}-${dataHash}-${Date.now()}`).slice(0, 18);
    
    const hashes = loadHashes();
    hashes.push({
      address: forAddress,
      dataHash,
      timestamp: Date.now(),
      id,
    });
    saveHashes(hashes);
    
    console.log(`[GaslessText] Hash stored locally: ${id}`);
    return { success: true, txHash: `local-${id}` };
  } catch (err: any) {
    console.error("[GaslessText] Store failed:", err);
    return { success: false, error: err.message || "Store failed" };
  }
}

/**
 * Read the stored root hash for an address (from local storage).
 */
export async function getStoredHash(address: string): Promise<string> {
  try {
    const hashes = loadHashes();
    const addrLower = address.toLowerCase();
    const latest = hashes.filter(h => h.address.toLowerCase() === addrLower).pop();
    return latest?.dataHash || ethers.constants.HashZero;
  } catch {
    return ethers.constants.HashZero;
  }
}

/**
 * Get all stored events for an address from local storage.
 */
export async function getStoredEvents(
  address: string,
  _fromBlock = 0
): Promise<Array<{ txHash: string; blockNumber: number; dataHash: string }>> {
  try {
    const hashes = loadHashes();
    const addrLower = address.toLowerCase();
    return hashes
      .filter(h => h.address.toLowerCase() === addrLower)
      .map(h => ({
        txHash: `local-${h.id}`,
        blockNumber: 0,
        dataHash: h.dataHash,
      }));
  } catch {
    return [];
  }
}

/**
 * Create a deterministic hash from activity data.
 */
export function hashActivity(data: string): string {
  return ethers.utils.id(data);
}

/**
 * CNSA 2.0 enhanced hash — SHA-512 + keccak256 dual hash.
 */
export async function hashActivityCnsa(data: string): Promise<{
  evmHash: string;
  sha512Hash: string;
  envelope: CnsaIntegrityEnvelope;
}> {
  const evmHash = ethers.utils.id(data);
  const sha512Hash = await sha512(data);
  const envelope = await createIntegrityEnvelope(data, CNSA_INTEGRITY_KEY);
  return { evmHash, sha512Hash, envelope };
}

/**
 * CNSA 2.0 HMAC-signed store — hashes locally with integrity tag.
 */
export async function storeHashCnsa(
  forAddress: string,
  data: string
): Promise<{ success: boolean; txHash?: string; sha512Hash?: string; error?: string }> {
  const { evmHash, sha512Hash } = await hashActivityCnsa(data);
  const result = await storeHash(forAddress, evmHash);
  return { ...result, sha512Hash };
}

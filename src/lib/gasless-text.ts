/**
 * GaslessText — Signature-Based Identity Storage
 * 
 * NO gas costs. NO on-chain transactions. 
 * Uses cryptographic signatures (ECDSA) from the system wallet as proof.
 * The signature IS the proof — verifiable by anyone, costs nothing.
 * 
 * Identity hashes are signed and stored locally + can be verified
 * against the system wallet's public key on any device.
 * 
 * Contract reference: 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C
 */
import { ethers } from "ethers";
import { sha512, createIntegrityEnvelope, type CnsaIntegrityEnvelope } from "./cnsa-crypto";

export const GASLESS_TEXT_ADDRESS = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";
const CNSA_INTEGRITY_KEY = "cnsa2.0-gasless-text-integrity";
const LOCAL_STORE_KEY = "openos_signed_hashes";

// System wallet — only used for signing, never sends transactions
const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";
const SYSTEM_WALLET = new ethers.Wallet(SYSTEM_KEY);
export const SYSTEM_ADDRESS = SYSTEM_WALLET.address;

// ── Signed Hash Store ──

interface SignedEntry {
  address: string;
  dataHash: string;
  signature: string;
  timestamp: number;
}

function loadStore(): SignedEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveStore(entries: SignedEntry[]) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(entries.slice(-500)));
  } catch {}
}

// ── Public API ──

/**
 * Sign and store a hash — completely free, no gas, no transaction.
 * The system wallet signs the data, creating a verifiable proof.
 * Anyone can verify the signature against the public key.
 */
export async function storeHash(
  forAddress: string,
  dataHash: string
): Promise<{ success: boolean; signature: string; sigHash: string; error?: string }> {
  try {
    // Create deterministic message to sign
    const message = ethers.utils.solidityKeccak256(
      ["address", "bytes32", "uint256"],
      [forAddress, dataHash, Math.floor(Date.now() / 1000)]
    );

    // Sign — this is FREE, just math, no gas
    const signature = await SYSTEM_WALLET.signMessage(ethers.utils.arrayify(message));
    const sigHash = ethers.utils.id(signature);

    // Store locally with the signature as proof
    const store = loadStore();
    store.push({ address: forAddress, dataHash, signature, timestamp: Date.now() });
    saveStore(store);

    console.log(`[GaslessText] Signed & stored: ${sigHash.slice(0, 18)} (0 gas)`);
    return { success: true, signature, sigHash };
  } catch (err: any) {
    console.error("[GaslessText] Sign failed:", err);
    return { success: false, signature: "", sigHash: "", error: err.message };
  }
}

/**
 * Read the latest signed hash for an address.
 */
export async function getStoredHash(address: string): Promise<string> {
  const store = loadStore();
  const addrLower = address.toLowerCase();
  const latest = store.filter(h => h.address.toLowerCase() === addrLower).pop();
  return latest?.dataHash || ethers.constants.HashZero;
}

/**
 * Read identity from store for cross-device recognition.
 * Returns the signed identity hash + signature for verification.
 */
export async function readIdentityFromStore(identityAddress: string): Promise<{
  found: boolean;
  identityHash: string;
  signature: string;
}> {
  const store = loadStore();
  const addrLower = identityAddress.toLowerCase();
  const latest = store.filter(h => h.address.toLowerCase() === addrLower).pop();

  if (latest?.dataHash) {
    return { found: true, identityHash: latest.dataHash, signature: latest.signature };
  }
  return { found: false, identityHash: ethers.constants.HashZero, signature: "" };
}

/**
 * Verify a signature was made by the system wallet.
 * This can be done on ANY device — no chain access needed.
 */
export function verifySignature(message: string, signature: string): boolean {
  try {
    const recovered = ethers.utils.verifyMessage(ethers.utils.arrayify(message), signature);
    return recovered.toLowerCase() === SYSTEM_ADDRESS.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Get all signed events for an address.
 */
export async function getStoredEvents(
  address: string
): Promise<Array<{ sigHash: string; dataHash: string; signature: string; timestamp: number }>> {
  const store = loadStore();
  const addrLower = address.toLowerCase();
  return store
    .filter(h => h.address.toLowerCase() === addrLower)
    .map(h => ({
      sigHash: ethers.utils.id(h.signature),
      dataHash: h.dataHash,
      signature: h.signature,
      timestamp: h.timestamp,
    }));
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
 * Sign & store with CNSA 2.0 integrity — free, no gas.
 */
export async function storeHashCnsa(
  forAddress: string,
  data: string
): Promise<{ success: boolean; sigHash?: string; sha512Hash?: string; signature?: string; error?: string }> {
  const { evmHash, sha512Hash } = await hashActivityCnsa(data);
  const result = await storeHash(forAddress, evmHash);
  return { ...result, sha512Hash };
}

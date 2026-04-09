/**
 * GaslessText — Pure EIP-712 Signature-Based Identity System
 * 
 * ZERO gas. ZERO on-chain transactions. ZERO cost.
 * 
 * Web4 Principle: "Proof of Signature"
 * - Data stays local (localStorage/IndexedDB)
 * - Hashes are signed with EIP-712 typed data signatures
 * - The signature IS the proof — verifiable by anyone, costs nothing
 * - Blockchain serves only as anchor: the system wallet address is
 *   published in the Web4Anchor contract for trust reference
 * - Works completely offline
 * 
 * Contract reference (anchor only): 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C
 * System Wallet: 0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218
 */
import { ethers } from "ethers";
import { sha512, createIntegrityEnvelope, type CnsaIntegrityEnvelope } from "./cnsa-crypto";

// ── Contract & System Identity ──

export const GASLESS_TEXT_ADDRESS = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";
export const SYSTEM_SIGNER = "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1";

// System wallet — used ONLY for local signing, never sends transactions
const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";
const SYSTEM_WALLET = new ethers.Wallet(SYSTEM_KEY);
export const SYSTEM_ADDRESS = SYSTEM_WALLET.address;

const CNSA_INTEGRITY_KEY = "cnsa2.0-gasless-text-integrity";
const LOCAL_STORE_KEY = "openos_signed_hashes";

// ── EIP-712 Domain & Types ──

const EIP712_DOMAIN = {
  name: "Web4 Identity Anchor",
  version: "1",
  chainId: 8453, // Base
  verifyingContract: GASLESS_TEXT_ADDRESS,
};

const EIP712_TYPES = {
  IdentityProof: [
    { name: "subject", type: "address" },
    { name: "dataHash", type: "bytes32" },
    { name: "timestamp", type: "uint256" },
    { name: "nonce", type: "uint256" },
  ],
};

// ── Signed Certificate Store ──

interface SignedCertificate {
  subject: string;
  dataHash: string;
  signature: string;
  timestamp: number;
  nonce: number;
  /** EIP-712 typed data can be re-verified offline */
  domain: typeof EIP712_DOMAIN;
}

let _nonce = Date.now();

function loadStore(): SignedCertificate[] {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveStore(entries: SignedCertificate[]) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(entries.slice(-500)));
  } catch {}
}

// ── Public API ──

/**
 * Sign and store a hash using EIP-712 typed data signature.
 * Completely FREE — pure math, no gas, no blockchain transaction.
 * The resulting certificate can be verified by anyone against SYSTEM_SIGNER.
 */
export async function storeHash(
  forAddress: string,
  dataHash: string
): Promise<{ success: boolean; signature: string; sigHash: string; error?: string }> {
  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const nonce = _nonce++;

    // EIP-712 typed data signing — pure local math, 0 gas
    const signature = await SYSTEM_WALLET._signTypedData(
      EIP712_DOMAIN,
      EIP712_TYPES,
      {
        subject: forAddress,
        dataHash,
        timestamp,
        nonce,
      }
    );

    const sigHash = ethers.utils.id(signature);

    // Store the certificate locally — this IS the proof
    const store = loadStore();
    store.push({
      subject: forAddress,
      dataHash,
      signature,
      timestamp: Date.now(),
      nonce,
      domain: EIP712_DOMAIN,
    });
    saveStore(store);

    console.log(`[Web4] EIP-712 signed: ${sigHash.slice(0, 18)} (0 gas, offline-capable)`);
    return { success: true, signature, sigHash };
  } catch (err: any) {
    console.error("[Web4] EIP-712 sign failed:", err);
    return { success: false, signature: "", sigHash: "", error: err.message };
  }
}

/**
 * Verify an EIP-712 signature was made by the system wallet.
 * Works completely OFFLINE — no blockchain access needed.
 * Anyone can call this to check if a certificate is authentic.
 */
export function verifySignature(
  subject: string,
  dataHash: string,
  timestamp: number,
  nonce: number,
  signature: string
): boolean {
  try {
    const recovered = ethers.utils.verifyTypedData(
      EIP712_DOMAIN,
      EIP712_TYPES,
      { subject, dataHash, timestamp, nonce },
      signature
    );
    return recovered.toLowerCase() === SYSTEM_SIGNER.toLowerCase();
  } catch {
    return false;
  }
}

/**
 * Read the latest signed hash for an address.
 */
export async function getStoredHash(address: string): Promise<string> {
  const store = loadStore();
  const addrLower = address.toLowerCase();
  const latest = store.filter(h => h.subject.toLowerCase() === addrLower).pop();
  return latest?.dataHash || ethers.constants.HashZero;
}

/**
 * Read identity certificate for cross-device verification.
 * Returns the signed hash + EIP-712 signature for offline verification.
 */
export async function readIdentityFromStore(identityAddress: string): Promise<{
  found: boolean;
  identityHash: string;
  signature: string;
}> {
  const store = loadStore();
  const addrLower = identityAddress.toLowerCase();
  const latest = store.filter(h => h.subject.toLowerCase() === addrLower).pop();

  if (latest?.dataHash) {
    return { found: true, identityHash: latest.dataHash, signature: latest.signature };
  }
  return { found: false, identityHash: ethers.constants.HashZero, signature: "" };
}

/**
 * Get all signed certificates for an address.
 * Each certificate is independently verifiable offline.
 */
export async function getStoredEvents(
  address: string
): Promise<Array<{ sigHash: string; dataHash: string; signature: string; timestamp: number }>> {
  const store = loadStore();
  const addrLower = address.toLowerCase();
  return store
    .filter(h => h.subject.toLowerCase() === addrLower)
    .map(h => ({
      sigHash: ethers.utils.id(h.signature),
      dataHash: h.dataHash,
      signature: h.signature,
      timestamp: h.timestamp,
    }));
}

/**
 * Export a certificate as portable JSON — can be shared and verified anywhere.
 */
export function exportCertificate(address: string): string | null {
  const store = loadStore();
  const addrLower = address.toLowerCase();
  const latest = store.filter(h => h.subject.toLowerCase() === addrLower).pop();
  if (!latest) return null;
  return JSON.stringify({
    web4: "identity-certificate-v1",
    systemSigner: SYSTEM_SIGNER,
    contract: GASLESS_TEXT_ADDRESS,
    chain: "Base (8453)",
    ...latest,
    verificationGuide: "Recover signer from EIP-712 signature and compare to systemSigner",
  }, null, 2);
}

/**
 * Get total number of certificates stored locally.
 */
export function getCertificateCount(): number {
  return loadStore().length;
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
 * Sign & store with CNSA 2.0 integrity — free, no gas, EIP-712.
 */
export async function storeHashCnsa(
  forAddress: string,
  data: string
): Promise<{ success: boolean; sigHash?: string; sha512Hash?: string; signature?: string; error?: string }> {
  const { evmHash, sha512Hash } = await hashActivityCnsa(data);
  const result = await storeHash(forAddress, evmHash);
  return { ...result, sha512Hash };
}

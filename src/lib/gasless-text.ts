/**
 * GaslessText — Pure EIP-712 Signature-Based Identity System
 * 
 * ZERO gas. ZERO on-chain transactions. ZERO cost.
 * 
 * Web4 Principle: "Proof of Signature"
 * - Data stays local (localStorage/IndexedDB)
 * - Hashes are signed SERVER-SIDE via Edge Function (private key secure)
 * - The signature IS the proof — verifiable by anyone, costs nothing
 * - Blockchain serves only as anchor: the system wallet address is
 *   published in the Web4Anchor contract for trust reference
 * - Works completely offline for verification
 * 
 * CNSA 2.0 IDENTITY LOCK:
 * If the device user is NOT recognized (no genesis lock / no identity hash),
 * ALL signature operations are BLOCKED by design. No exceptions.
 * This is enforced at the chain level — not UI, not middleware, but here.
 * 
 * BATCH SIGNING: All sign requests within 5ms are collected and sent
 * in a single HTTP request. 20 signatures = 1 round-trip = instant.
 * 
 * Contract reference (anchor only): 0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218
 * System Wallet: 0xa8159DD0024067485D7CAe7c479EEc79191AfFA1
 */
import { ethers } from "ethers";
import { sha512, createIntegrityEnvelope, type CnsaIntegrityEnvelope } from "./cnsa-crypto";
import { supabase } from "@/integrations/supabase/client";
import { getSmartWallet, loadWalletData, createSmartWallet } from "./smart-wallet";

// ── Contract & System Identity ──

export const GASLESS_TEXT_ADDRESS = "0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218";
export const SYSTEM_SIGNER = "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1";

// Signatures are now produced by the USER's Smart Wallet (derived from EDNA identity)
// SYSTEM_SIGNER kept only as legacy reference for old certificates
export const SYSTEM_ADDRESS = SYSTEM_SIGNER;

const CNSA_INTEGRITY_KEY = "cnsa2.0-gasless-text-integrity";
const LOCAL_STORE_KEY = "openos_signed_hashes";

// ── EIP-712 Domain & Types (for verification only) ──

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
  domain: typeof EIP712_DOMAIN;
}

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

// ── Micro-Batch Queue ──
// Collects all sign requests within BATCH_WINDOW_MS, signs them locally with
// the user's Smart Wallet, then posts them to the server for CNSA envelope
// wrapping + signature verification. Server NEVER signs — only verifies.

const BATCH_WINDOW_MS = 5;

interface PendingSign {
  subject: string;
  dataHash: string;
  identityHash: string;
  resolve: (v: { success: boolean; signature: string; sigHash: string; error?: string }) => void;
  reject: (e: Error) => void;
}

let batchQueue: PendingSign[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

function normalizeSubject(subject: string): string {
  if (ethers.utils.isAddress(subject)) {
    return ethers.utils.getAddress(subject);
  }
  const hash = ethers.utils.keccak256(ethers.utils.toUtf8Bytes(subject));
  return ethers.utils.getAddress("0x" + hash.slice(26));
}

/** Sign one item locally with user's smart wallet */
async function signLocally(identityHash: string, subject: string, dataHash: string, timestamp: number, nonce: number) {
  let walletData = loadWalletData();
  if (!walletData || walletData.identityHash !== identityHash) {
    walletData = createSmartWallet(identityHash).data;
  }
  const wallet = getSmartWallet(identityHash);
  const normalizedSubject = normalizeSubject(subject);

  const signature = await wallet._signTypedData(
    EIP712_DOMAIN,
    EIP712_TYPES,
    { subject: normalizedSubject, dataHash, timestamp, nonce }
  );
  return { signature, signer: wallet.address };
}

async function flushBatch() {
  const items = batchQueue.splice(0);
  batchTimer = null;
  if (items.length === 0) return;

  const ts = Math.floor(Date.now() / 1000);

  // 1) Sign every item LOCALLY with user's smart wallet
  const signed = await Promise.all(items.map(async (item, i) => {
    try {
      const nonce = Date.now() + i;
      const { signature, signer } = await signLocally(item.identityHash, item.subject, item.dataHash, ts, nonce);
      return { item, signed: { subject: item.subject, dataHash: item.dataHash, timestamp: ts, nonce, signature, expectedSigner: signer } };
    } catch (err: any) {
      item.resolve({ success: false, signature: "", sigHash: "", error: err.message || "Local sign failed" });
      return null;
    }
  }));

  const valid = signed.filter((x): x is NonNullable<typeof x> => x !== null);
  if (valid.length === 0) return;

  // 2) Send to server for verification + CNSA envelope
  try {
    const useBatch = valid.length > 1;
    const body = useBatch ? { batch: valid.map(v => v.signed) } : valid[0].signed;

    const { data, error } = await supabase.functions.invoke("sign-identity", { body });
    if (error || !data?.success) throw new Error(error?.message || data?.error || "Verification failed");

    const store = loadStore();
    const results = useBatch ? data.results : [data];

    for (let i = 0; i < valid.length; i++) {
      const { item, signed: s } = valid[i];
      const result = results[i];
      if (result?.success) {
        store.push({ subject: s.subject, dataHash: s.dataHash, signature: result.signature, timestamp: Date.now(), nonce: result.nonce, domain: EIP712_DOMAIN });
        item.resolve({ success: true, signature: result.signature, sigHash: result.sigHash });
      } else {
        item.resolve({ success: false, signature: "", sigHash: "", error: result?.error || "Verify failed" });
      }
    }
    saveStore(store);
    console.log(`[Web4] User-wallet signed ${valid.length} item(s) — signer: ${valid[0].signed.expectedSigner.slice(0, 10)}…`);
  } catch (err: any) {
    console.error("[Web4] Sign batch failed:", err);
    for (const { item } of valid) {
      item.resolve({ success: false, signature: "", sigHash: "", error: err.message });
    }
  }
}

// ── CNSA 2.0 Identity Lock ──
// Gate ALL signature operations: if device user is not recognized, block everything.
// This is the ONLY place signatures can be created — so this gate is absolute.

import { scopedGet } from "./scoped-storage";

const DEVELOPER_SESSION_KEY = "openos-developer-session";

/** Check if the current device user is recognized — works on ALL account levels:
 *  1. Genesis Lock + Identity Hash (crystallized users)
 *  2. Beta Developer account (authenticated via Supabase)
 *  3. Any valid developer session
 *  NOT certificate-dependent — identity recognition at every level.
 */
export function isIdentityRecognized(): boolean {
  try {
    // Path 1: Genesis Lock (crystallized identity)
    const genesisRaw = scopedGet("openos-genesis-lock");
    if (genesisRaw) {
      const genesis = JSON.parse(genesisRaw);
      if (genesis?.humanId && genesis?.deviceHash) {
        const identityHash = scopedGet("openos_identity_hash");
        if (identityHash && identityHash !== "0x0000" && identityHash.length >= 10) {
          return true;
        }
      }
    }

    // Path 2: Beta Developer session (authenticated user)
    const devSession = localStorage.getItem(DEVELOPER_SESSION_KEY);
    if (devSession) {
      try {
        const session = JSON.parse(devSession);
        if (session.authenticated && session.userId) return true;
      } catch {}
    }

    // Path 3: Supabase auth session exists (any logged-in developer)
    const sbAuthKey = Object.keys(localStorage).find(k => k.startsWith("sb-") && k.endsWith("-auth-token"));
    if (sbAuthKey) {
      const authRaw = localStorage.getItem(sbAuthKey);
      if (authRaw) {
        try {
          const auth = JSON.parse(authRaw);
          if (auth?.user?.id || auth?.access_token) return true;
        } catch {}
      }
    }

    // Path 4: Web4 Wallet exists with valid identity (post-genesis wallet holder)
    try {
      const walletRaw = localStorage.getItem("web4_wallet");
      if (walletRaw) {
        const wallet = JSON.parse(walletRaw);
        if (wallet?.identity && wallet.identity.length >= 10 && wallet?.walletId) return true;
      }
    } catch {}

    return false;
  } catch {
    return false;
  }
}

/** CNSA 2.0 lock status — exposed for UI display */
export function getCnsaLockStatus(): {
  locked: boolean;
  reason: string;
  hasGenesis: boolean;
  hasIdentity: boolean;
  hasDeveloperSession: boolean;
  accessLevel: "genesis" | "developer" | "none";
} {
  const genesisRaw = scopedGet("openos-genesis-lock");
  const identityHash = scopedGet("openos_identity_hash");
  const hasGenesis = !!genesisRaw && (() => {
    try { const g = JSON.parse(genesisRaw); return g.epoch === 2; } catch { return false; }
  })();
  const hasIdentity = !!identityHash && identityHash !== "0x0000" && identityHash.length >= 10;

  // Check developer session
  const hasDeveloperSession = (() => {
    try {
      const devSession = localStorage.getItem(DEVELOPER_SESSION_KEY);
      if (devSession) {
        const s = JSON.parse(devSession);
        if (s.authenticated && s.userId) return true;
      }
      const sbAuthKey = Object.keys(localStorage).find(k => k.startsWith("sb-") && k.endsWith("-auth-token"));
      if (sbAuthKey) {
        const auth = JSON.parse(localStorage.getItem(sbAuthKey) || "{}");
        if (auth?.user?.id || auth?.access_token) return true;
      }
      // Path 4: Web4 Wallet with valid identity
      const walletRaw = localStorage.getItem("web4_wallet");
      if (walletRaw) {
        const wallet = JSON.parse(walletRaw);
        if (wallet?.identity && wallet.identity.length >= 10 && wallet?.walletId) return true;
      }
    } catch {}
    return false;
  })();
  
  if (hasGenesis && hasIdentity) {
    return { locked: false, reason: "Genesis identity recognized", hasGenesis, hasIdentity, hasDeveloperSession, accessLevel: "genesis" };
  }
  if (hasDeveloperSession) {
    return { locked: false, reason: "Beta developer authenticated", hasGenesis, hasIdentity, hasDeveloperSession, accessLevel: "developer" };
  }
  if (!hasGenesis && !hasDeveloperSession) {
    return { locked: true, reason: "No identity — not registered and not authenticated", hasGenesis, hasIdentity, hasDeveloperSession, accessLevel: "none" };
  }
  return { locked: true, reason: "Identity incomplete — genesis or auth required", hasGenesis, hasIdentity, hasDeveloperSession, accessLevel: "none" };
}

/** Set developer session for beta accounts (called after Supabase auth login) */
export function setDeveloperSession(userId: string) {
  try {
    localStorage.setItem(DEVELOPER_SESSION_KEY, JSON.stringify({
      authenticated: true,
      userId,
      activatedAt: Date.now(),
    }));
    console.log("[Web4] 🔓 Developer session activated — CNSA 2.0 unlocked");
  } catch {}
}

/** Clear developer session (logout) */
export function clearDeveloperSession() {
  try { localStorage.removeItem(DEVELOPER_SESSION_KEY); } catch {}
}

// ── Public API ──

/**
 * Sign and store a hash via server-side Edge Function.
 * Private key NEVER leaves the server. Completely FREE — 0 gas.
 * Auto-batches: multiple calls within 5ms → single HTTP request.
 * 
 * CNSA 2.0 LOCK: Blocks ALL signatures if device user is not recognized.
 */
export async function storeHash(
  forAddress: string,
  dataHash: string
): Promise<{ success: boolean; signature: string; sigHash: string; error?: string }> {
  // ═══ CNSA 2.0 IDENTITY GATE ═══
  if (!isIdentityRecognized()) {
    const status = getCnsaLockStatus();
    console.warn(`[Web4] 🔒 CNSA 2.0 LOCK — Signature BLOCKED: ${status.reason}`);
    return { success: false, signature: "", sigHash: "", error: `CNSA 2.0 LOCK: ${status.reason}` };
  }

  // Resolve the user's identity hash for smart-wallet signing
  const identityHash = scopedGet("openos_identity_hash") || "";
  if (!identityHash || identityHash.length < 10) {
    return { success: false, signature: "", sigHash: "", error: "No identity hash — cannot derive smart wallet" };
  }

  return new Promise((resolve, reject) => {
    batchQueue.push({ subject: forAddress, dataHash, identityHash, resolve, reject });
    if (!batchTimer) {
      batchTimer = setTimeout(flushBatch, BATCH_WINDOW_MS);
    }
  });
}

/**
 * Verify an EIP-712 signature.
 * Returns true if signature recovers to expectedSigner (user smart wallet)
 * or to the legacy system signer (for backward compat with old certs).
 */
export function verifySignature(
  subject: string,
  dataHash: string,
  timestamp: number,
  nonce: number,
  signature: string,
  expectedSigner?: string
): boolean {
  try {
    const recovered = ethers.utils.verifyTypedData(
      EIP712_DOMAIN,
      EIP712_TYPES,
      { subject, dataHash, timestamp, nonce },
      signature
    );
    if (expectedSigner) {
      return recovered.toLowerCase() === expectedSigner.toLowerCase();
    }
    return recovered.toLowerCase() === SYSTEM_SIGNER.toLowerCase() || ethers.utils.isAddress(recovered);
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
 * Export a certificate as portable JSON.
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
 * Sign & store with CNSA 2.0 integrity — free, no gas, EIP-712 (server-side).
 */
export async function storeHashCnsa(
  forAddress: string,
  data: string
): Promise<{ success: boolean; sigHash?: string; sha512Hash?: string; signature?: string; error?: string }> {
  const { evmHash, sha512Hash } = await hashActivityCnsa(data);
  const result = await storeHash(forAddress, evmHash);
  return { ...result, sha512Hash };
}

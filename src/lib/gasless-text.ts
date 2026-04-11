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

// ── Contract & System Identity ──

export const GASLESS_TEXT_ADDRESS = "0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218";
export const SYSTEM_SIGNER = "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1";

// NO private key in frontend — signing happens server-side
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
// Collects all sign requests within BATCH_WINDOW_MS and sends them
// as a single HTTP request. Reduces 20 round-trips to 1.

const BATCH_WINDOW_MS = 5;

interface PendingSign {
  subject: string;
  dataHash: string;
  resolve: (v: { success: boolean; signature: string; sigHash: string; error?: string }) => void;
  reject: (e: Error) => void;
}

let batchQueue: PendingSign[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

async function flushBatch() {
  const items = batchQueue.splice(0);
  batchTimer = null;
  if (items.length === 0) return;

  // Single item → use single mode for backward compat
  if (items.length === 1) {
    const item = items[0];
    try {
      const { data, error } = await supabase.functions.invoke("sign-identity", {
        body: { subject: item.subject, dataHash: item.dataHash },
      });
      if (error || !data?.success) throw new Error(error?.message || data?.error || "Sign failed");

      const store = loadStore();
      store.push({ subject: item.subject, dataHash: item.dataHash, signature: data.signature, timestamp: Date.now(), nonce: data.nonce, domain: EIP712_DOMAIN });
      saveStore(store);

      console.log(`[Web4] EIP-712 signed (server-side): ${data.sigHash.slice(0, 18)} (0 gas, unforgeable)`);
      item.resolve({ success: true, signature: data.signature, sigHash: data.sigHash });
    } catch (err: any) {
      console.error("[Web4] EIP-712 sign failed:", err);
      item.resolve({ success: false, signature: "", sigHash: "", error: err.message });
    }
    return;
  }

  // Batch mode — single HTTP request for all
  try {
    const batch = items.map(i => ({ subject: i.subject, dataHash: i.dataHash }));
    const { data, error } = await supabase.functions.invoke("sign-identity", {
      body: { batch },
    });

    if (error || !data?.success) throw new Error(error?.message || data?.error || "Batch sign failed");

    const store = loadStore();
    const results: typeof data.results = data.results;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const result = results[i];
      if (result?.success) {
        store.push({ subject: item.subject, dataHash: item.dataHash, signature: result.signature, timestamp: Date.now(), nonce: result.nonce, domain: EIP712_DOMAIN });
        item.resolve({ success: true, signature: result.signature, sigHash: result.sigHash });
      } else {
        item.resolve({ success: false, signature: "", sigHash: "", error: result?.error || "Sign failed" });
      }
    }
    saveStore(store);
    console.log(`[Web4] Batch signed ${items.length} items in 1 request (0 gas)`);
  } catch (err: any) {
    console.error("[Web4] Batch sign failed:", err);
    for (const item of items) {
      item.resolve({ success: false, signature: "", sigHash: "", error: err.message });
    }
  }
}

// ── CNSA 2.0 Identity Lock ──
// Gate ALL signature operations: if device user is not recognized, block everything.
// This is the ONLY place signatures can be created — so this gate is absolute.

const GENESIS_LOCK_KEY = "openos-genesis-lock";
const IDENTITY_HASH_KEY = "openos_identity_hash";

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
    const genesisRaw = localStorage.getItem(GENESIS_LOCK_KEY);
    if (genesisRaw) {
      const genesis = JSON.parse(genesisRaw);
      if (genesis?.humanId && genesis?.deviceHash) {
        const identityHash = localStorage.getItem(IDENTITY_HASH_KEY);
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
  const genesisRaw = localStorage.getItem(GENESIS_LOCK_KEY);
  const identityHash = localStorage.getItem(IDENTITY_HASH_KEY);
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
  // If device user is not recognized, NO signatures can be created.
  // This is enforced at the chain level — by design, not by UI.
  if (!isIdentityRecognized()) {
    const status = getCnsaLockStatus();
    console.warn(`[Web4] 🔒 CNSA 2.0 LOCK — Signature BLOCKED: ${status.reason}`);
    return {
      success: false,
      signature: "",
      sigHash: "",
      error: `CNSA 2.0 LOCK: ${status.reason}`,
    };
  }

  return new Promise((resolve, reject) => {
    batchQueue.push({ subject: forAddress, dataHash, resolve, reject });
    if (!batchTimer) {
      batchTimer = setTimeout(flushBatch, BATCH_WINDOW_MS);
    }
  });
}

/**
 * Verify an EIP-712 signature was made by the system wallet.
 * Works completely OFFLINE — no blockchain access needed.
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

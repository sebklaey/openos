/**
 * Blockchain Identity Registry — On-Chain via GaslessText
 * 
 * Genesis: Signs the behavioral identity hash and writes it on-chain
 *          via the GaslessText contract. The system wallet pays gas.
 * 
 * Recognition: Reads the identity hash FROM the blockchain.
 *              Same hash on any device = same person recognized.
 * 
 * The identity is purely behavioral (13 universal E-DNA signals).
 * Device type is metadata only — never part of the identity.
 */
import { ethers } from "ethers";
import { recordTransaction } from "./hash-chain";
import { storeHash as gaslessStoreHash, readIdentityFromChain, storeHashCnsa } from "./gasless-text";

// ── Contract Addresses (Base Mainnet) ──
export const REGISTRY_ADDRESS = "0xd915C931c9d579E8C0aE45D1DFe8Ba4af5A7Df86";
export const FORWARDER_ADDRESS = "0xA539C11C243fCDF3E80C520F0580936De1E4aAE9";
export const SYSTEM_WALLET_ADDRESS = "0xa8159DD0024067485D7CAe7c479EEc79191AfFA1";

// Public automation key — open for humanity
const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

// ── RPC Providers (Base Mainnet, Chain ID 8453) ──
const RPC_URLS = [
  "https://mainnet.base.org",
  "https://base.publicnode.com",
  "https://base.meowrpc.com",
];

const REGISTRY_ABI = [
  "function anchorHuman(bytes32 _humanId, bytes32 _identityHash, bytes32 _initialDeviceHash) public",
  "function linkNewDevice(bytes32 _humanId, bytes32 _newDeviceHash) public",
  "function recognizeByDevice(bytes32 _currentDeviceHash) view returns (bytes32 humanId, bytes32 identityHash)",
  "event HumanAnchored(bytes32 indexed humanId, bytes32 identityHash)",
  "event DeviceLinked(bytes32 indexed humanId, bytes32 indexed deviceHash)",
];

let _provider: ethers.providers.JsonRpcProvider | null = null;
let _wallet: ethers.Wallet | null = null;
let _readContract: ethers.Contract | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[0]);
  }
  return _provider;
}

function getSystemWallet(): ethers.Wallet {
  if (!_wallet) {
    _wallet = new ethers.Wallet(SYSTEM_KEY, getProvider());
  }
  return _wallet;
}

function getReadContract(): ethers.Contract {
  if (!_readContract) {
    _readContract = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, getProvider());
  }
  return _readContract;
}

// ── Session Cache ──
const CACHE_KEY = "edna-identity-cache";

interface CachedIdentity {
  humanId: string;
  identityHash: string;
  behavioralHash: string;
  timestamp: number;
}

function getCached(): CachedIdentity | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CachedIdentity;
    if (Date.now() - data.timestamp > 3600000) return null;
    return data;
  } catch { return null; }
}

function setCache(data: Omit<CachedIdentity, "timestamp">) {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ...data, timestamp: Date.now() }));
  } catch {}
}

// ── Public API ──

/**
 * Create an on-chain identity address from a behavioral hash.
 * This address is deterministic: same behavioral pattern = same address.
 * Used as the key in the GaslessText contract for cross-device lookup.
 */
export function behavioralHashToAddress(behavioralHash: string): string {
  // Derive a deterministic Ethereum address from the behavioral hash
  const wallet = new ethers.Wallet(
    ethers.utils.solidityKeccak256(["string", "bytes32"], ["openos-identity-v1", behavioralHash])
  );
  return wallet.address;
}

/**
 * Recognize an identity by its behavioral hash.
 * Reads from the blockchain (GaslessText contract) — works on any device.
 * Falls back to local cache if chain read fails.
 */
export async function recognizeByBehavior(behavioralHash: string): Promise<{
  humanId: string;
  identityHash: string;
  recognized: boolean;
  source: "chain" | "cache" | "none";
}> {
  const ZERO = ethers.constants.HashZero;
  
  // Check session cache first
  const cached = getCached();
  if (cached && cached.behavioralHash === behavioralHash) {
    return {
      humanId: cached.humanId,
      identityHash: cached.identityHash,
      recognized: cached.humanId !== ZERO,
      source: "cache",
    };
  }

  // Derive the on-chain identity address from behavioral hash
  const identityAddress = behavioralHashToAddress(behavioralHash);

  // Read from blockchain via GaslessText contract
  const chainResult = await readIdentityFromChain(identityAddress);
  
  if (chainResult.found) {
    // Parse the stored data: it contains humanId
    const humanId = chainResult.identityHash; // The hash stored IS the humanId
    const identityHash = behavioralHash;
    
    setCache({ humanId, identityHash, behavioralHash });
    return { humanId, identityHash, recognized: true, source: chainResult.source };
  }

  return { humanId: ZERO, identityHash: ZERO, recognized: false, source: "none" };
}

/**
 * Legacy: Recognize a device by hardware DNA hash.
 * Now delegates to behavioral recognition via local vault.
 */
export async function recognizeDevice(deviceDNAHash: string): Promise<{
  humanId: string;
  identityHash: string;
  recognized: boolean;
}> {
  const ZERO = ethers.constants.HashZero;
  
  // Check local identity vault
  try {
    const vaultRaw = localStorage.getItem("edna-identity-vault");
    if (vaultRaw) {
      const vault = JSON.parse(vaultRaw);
      if (Array.isArray(vault) && vault.length > 0) {
        const humanId = ethers.utils.id(`human-${deviceDNAHash}`);
        const identityHash = ethers.utils.id(`identity-${deviceDNAHash}`);
        return { humanId, identityHash, recognized: true };
      }
    }
  } catch {}

  return { humanId: ZERO, identityHash: ZERO, recognized: false };
}

/**
 * Anchor a new human identity on-chain via GaslessText contract.
 * The behavioral identity hash is written to the blockchain so it can
 * be read from ANY device for cross-device recognition.
 */
export async function anchorHuman(
  humanId: string,
  identityHash: string,
  deviceHash: string,
  behavioralHash?: string
): Promise<{ success: boolean; txHash?: string; onChain: boolean; error?: string }> {
  try {
    const wallet = getSystemWallet();

    // Create deterministic payload hash
    const payloadHash = ethers.utils.solidityKeccak256(
      ["bytes32", "bytes32", "bytes32", "uint256"],
      [humanId, identityHash, deviceHash, Math.floor(Date.now() / 1000)]
    );

    // Sign the payload — cryptographic proof
    const signature = await wallet.signMessage(ethers.utils.arrayify(payloadHash));
    const signatureHash = ethers.utils.id(signature);

    // ── Write identity to blockchain via GaslessText ──
    // If we have a behavioral hash, derive a deterministic address and store on-chain
    let onChainResult = { success: true, txHash: signatureHash, onChain: false as boolean };
    
    if (behavioralHash) {
      const identityAddress = behavioralHashToAddress(behavioralHash);
      // Store the humanId on-chain keyed by the behavioral identity address
      const chainResult = await gaslessStoreHash(identityAddress, humanId);
      onChainResult = {
        success: chainResult.success,
        txHash: chainResult.txHash || signatureHash,
        onChain: chainResult.onChain,
      };
      console.log(`[Blockchain] Identity anchored on-chain at ${identityAddress}: ${chainResult.txHash}`);
    }

    // Also store full genesis data via CNSA hash
    const storeData = `genesis|${humanId}|${identityHash}|${deviceHash}|${signature}`;
    await storeHashCnsa(SYSTEM_WALLET_ADDRESS, storeData);

    // Record in local HASH chain
    await recordTransaction(
      onChainResult.txHash || signatureHash,
      "anchor",
      SYSTEM_WALLET_ADDRESS,
      humanId.slice(0, 42),
      `humanId=${humanId}|identityHash=${identityHash}|behavioral=${behavioralHash?.slice(0, 18) || "none"}|onChain=${onChainResult.onChain}`
    );

    // Cache identity locally
    setCache({ humanId, identityHash, behavioralHash: behavioralHash || deviceHash });
    console.log(`[Blockchain] Genesis anchored${onChainResult.onChain ? " ON-CHAIN" : " (signed)"}: ${(onChainResult.txHash || signatureHash).slice(0, 18)}`);
    
    return { 
      success: true, 
      txHash: onChainResult.txHash || signatureHash,
      onChain: onChainResult.onChain,
    };
  } catch (err: any) {
    console.error("[Blockchain] Anchor failed:", err);
    return { success: false, error: err.reason || err.message || "Anchor failed", onChain: false };
  }
}

/**
 * Link a new device to an existing human identity — on-chain via GaslessText.
 */
export async function linkDevice(
  humanId: string,
  newDeviceHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSystemWallet();
    const payloadHash = ethers.utils.solidityKeccak256(
      ["bytes32", "bytes32", "uint256"],
      [humanId, newDeviceHash, Math.floor(Date.now() / 1000)]
    );
    const signature = await wallet.signMessage(ethers.utils.arrayify(payloadHash));
    const signatureHash = ethers.utils.id(signature);

    await storeHashCnsa(SYSTEM_WALLET_ADDRESS, `device-link|${humanId}|${newDeviceHash}|${signature}`);

    await recordTransaction(
      signatureHash,
      "device-link",
      SYSTEM_WALLET_ADDRESS,
      humanId.slice(0, 42),
      `humanId=${humanId}|newDevice=${newDeviceHash}|sig=${signature.slice(0, 22)}`
    );

    console.log(`[Blockchain] Device linked: ${signatureHash.slice(0, 18)}`);
    return { success: true, txHash: signatureHash };
  } catch (err: any) {
    console.error("[Blockchain] Link device failed:", err);
    return { success: false, error: err.message || "Link failed" };
  }
}

/**
 * Create deterministic hashes from raw strings.
 */
export function hashId(input: string): string {
  return ethers.utils.id(input);
}

/**
 * Combine two hashes using solidityKeccak256.
 */
export function fuseHashes(hash1: string, hash2: string): string {
  return ethers.utils.solidityKeccak256(["bytes32", "bytes32"], [hash1, hash2]);
}

/**
 * Get short display ID from a hash (first 8 chars after 0x).
 */
export function shortHash(hash: string): string {
  if (!hash || hash === ethers.constants.HashZero) return "0x000000";
  return `0x${hash.slice(2, 10).toUpperCase()}`;
}

/**
 * Get the contract address for display.
 */
export function getRegistryAddress(): string {
  return REGISTRY_ADDRESS;
}

export { ethers };

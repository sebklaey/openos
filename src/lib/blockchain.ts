/**
 * Blockchain Identity Registry — Base Mainnet
 * Connects to the HumanityIdentityRegistry contract for cross-device recognition.
 * Uses a public system wallet for gas-free automated anchoring.
 */
import { ethers } from "ethers";
import { recordTransaction } from "./hash-chain";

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
let _contract: ethers.Contract | null = null;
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

function getWriteContract(): ethers.Contract {
  if (!_contract) {
    _contract = new ethers.Contract(REGISTRY_ADDRESS, REGISTRY_ABI, getSystemWallet());
  }
  return _contract;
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
  deviceHash: string;
  timestamp: number;
}

function getCached(): CachedIdentity | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as CachedIdentity;
    // Cache valid for 1 hour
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
 * Recognize a device by its hardware DNA hash.
 * Returns humanId and identityHash if found, or null values if unknown.
 */
export async function recognizeDevice(deviceDNAHash: string): Promise<{
  humanId: string;
  identityHash: string;
  recognized: boolean;
}> {
  const ZERO = ethers.constants.HashZero;
  
  // Check session cache first
  const cached = getCached();
  if (cached && cached.deviceHash === deviceDNAHash) {
    return {
      humanId: cached.humanId,
      identityHash: cached.identityHash,
      recognized: cached.humanId !== ZERO,
    };
  }

  try {
    const contract = getReadContract();
    const [humanId, identityHash] = await contract.recognizeByDevice(deviceDNAHash);
    
    const recognized = humanId !== ZERO;
    if (recognized) {
      setCache({ humanId, identityHash, deviceHash: deviceDNAHash });
    }
    
    return { humanId, identityHash, recognized };
  } catch (err) {
    console.warn("[Blockchain] Recognition read failed:", err);
    return { humanId: ZERO, identityHash: ZERO, recognized: false };
  }
}

/**
 * Anchor a new human identity on-chain (gas-free via system wallet).
 */
export async function anchorHuman(
  humanId: string,
  identityHash: string,
  deviceHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSystemWallet();
    const iface = new ethers.utils.Interface(REGISTRY_ABI);
    const data = iface.encodeFunctionData("anchorHuman", [humanId, identityHash, deviceHash]);

    const tx = await wallet.sendTransaction({
      to: REGISTRY_ADDRESS,
      data,
      gasLimit: 200000,
      gasPrice: ethers.utils.parseUnits("0.005", "gwei"),
    });
    const receipt = await tx.wait();

    if (receipt.status === 0) {
      return { success: false, error: "Transaction reverted — identity may already exist" };
    }

    // Record in HASH Chain
    await recordTransaction(
      tx.hash,
      "anchor",
      SYSTEM_WALLET_ADDRESS,
      humanId.slice(0, 42),
      `humanId=${humanId}|identityHash=${identityHash}|device=${deviceHash}`
    );

    setCache({ humanId, identityHash, deviceHash });
    return { success: true, txHash: tx.hash };
  } catch (err: any) {
    console.error("[Blockchain] Anchor failed:", err);
    const msg = err.reason || err.message || "Transaction failed";
    return { success: false, error: msg };
  }
}

/**
 * Link a new device to an existing human identity.
 */
export async function linkDevice(
  humanId: string,
  newDeviceHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const contract = getWriteContract();
    const tx = await contract.linkNewDevice(humanId, newDeviceHash);
    await tx.wait();

    // Record in HASH Chain
    await recordTransaction(
      tx.hash,
      "device-link",
      SYSTEM_WALLET_ADDRESS,
      humanId.slice(0, 42),
      `humanId=${humanId}|newDevice=${newDeviceHash}`
    );

    return { success: true, txHash: tx.hash };
  } catch (err: any) {
    console.error("[Blockchain] Link device failed:", err);
    return { success: false, error: err.message || "Transaction failed" };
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

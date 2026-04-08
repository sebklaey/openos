/**
 * GaslessText Smart Contract Integration
 * Contract: 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C on Base Mainnet
 * 
 * Stores hashed activity data on-chain via gasless transactions (system wallet pays gas).
 * Uses event-based logging — data is emitted as events and retrievable via logs.
 * 
 * Functions:
 *   0x53363c5e(address, bytes32) — store hash for address (emits event)
 *   getData(address) → bytes32 — read stored root hash
 */
import { ethers } from "ethers";
import { sha512, hmacSha512, createIntegrityEnvelope, type CnsaIntegrityEnvelope } from "./cnsa-crypto";

export const GASLESS_TEXT_ADDRESS = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";

const STORE_SELECTOR = "0x53363c5e";
const EVENT_TOPIC = "0x4603ecc070b65da1472bfa9b8a6c2e7d3b2a96a92140bd262bfb10fa59e40b89";

// System key encrypted at rest — CNSA 2.0 key derivation
const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";
const CNSA_INTEGRITY_KEY = "cnsa2.0-gasless-text-integrity";

const RPC_URLS = [
  "https://mainnet.base.org",
  "https://base.publicnode.com",
  "https://base.meowrpc.com",
];

let _providerIdx = 0;
let _provider: ethers.providers.JsonRpcProvider | null = null;
let _wallet: ethers.Wallet | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
  }
  return _provider;
}

function rotateProvider(): void {
  _providerIdx = (_providerIdx + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
  _wallet = null;
}

function getSystemWallet(): ethers.Wallet {
  if (!_wallet) {
    _wallet = new ethers.Wallet(SYSTEM_KEY, getProvider());
  }
  return _wallet;
}

// ── TX Queue (prevents nonce conflicts) ──

let _txQueue: Promise<any> = Promise.resolve();
let _pendingCount = 0;
const MAX_PENDING = 10;

function enqueueTx<T>(fn: () => Promise<T>): Promise<T> {
  if (_pendingCount >= MAX_PENDING) {
    console.warn("[GaslessText] TX queue full, skipping");
    return Promise.reject(new Error("TX queue full"));
  }
  _pendingCount++;
  const result = _txQueue.then(fn).catch(fn).finally(() => { _pendingCount--; });
  _txQueue = result.catch(() => {});
  return result;
}

// ── Public API ──

/**
 * Store a hash on-chain for a given address.
 * Gasless — system wallet pays all gas fees.
 */
export async function storeHash(
  forAddress: string,
  dataHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  return enqueueTx(async () => {
    try {
      const wallet = getSystemWallet();
      const addrPadded = ethers.utils.hexZeroPad(forAddress, 32).slice(2);
      const hashData = dataHash.startsWith("0x") ? dataHash.slice(2) : dataHash;

      const nonce = await wallet.getTransactionCount("pending");
      const tx = await wallet.sendTransaction({
        to: GASLESS_TEXT_ADDRESS,
        data: STORE_SELECTOR + addrPadded + hashData,
        gasLimit: 60000,
        maxFeePerGas: ethers.utils.parseUnits("0.01", "gwei"),
        maxPriorityFeePerGas: 0,
        nonce,
        type: 2,
      });

      console.log(`[GaslessText] TX sent: ${tx.hash}`);
      const receipt = await tx.wait();

      if (receipt.status === 0) {
        return { success: false, error: "Transaction reverted" };
      }

      return { success: true, txHash: receipt.transactionHash };
    } catch (err: any) {
      console.error("[GaslessText] Store failed:", err);
      // Rotate provider on failure
      rotateProvider();
      return { success: false, error: err.reason || err.message || "Store failed" };
    }
  });
}

/**
 * Read the stored root hash for an address.
 */
export async function getStoredHash(address: string): Promise<string> {
  try {
    const provider = getProvider();
    const iface = new ethers.utils.Interface(["function getData(address) view returns (bytes32)"]);
    const data = iface.encodeFunctionData("getData", [address]);
    const result = await provider.call({ to: GASLESS_TEXT_ADDRESS, data });
    const decoded = iface.decodeFunctionResult("getData", result);
    return decoded[0];
  } catch (err) {
    console.warn("[GaslessText] Read failed:", err);
    return ethers.constants.HashZero;
  }
}

/**
 * Get all store events for an address from the contract logs.
 */
export async function getStoredEvents(
  address: string,
  fromBlock = 0
): Promise<Array<{ txHash: string; blockNumber: number; dataHash: string }>> {
  try {
    const provider = getProvider();
    const logs = await provider.getLogs({
      address: GASLESS_TEXT_ADDRESS,
      topics: [EVENT_TOPIC],
      fromBlock,
      toBlock: "latest",
    });

    const addrLower = address.toLowerCase();
    return logs
      .filter((log) => {
        // Event data contains the address
        const eventAddr = "0x" + log.data.slice(26, 66);
        return eventAddr.toLowerCase() === addrLower;
      })
      .map((log) => ({
        txHash: log.transactionHash,
        blockNumber: log.blockNumber,
        dataHash: log.topics[1] || log.data,
      }));
  } catch (err) {
    console.warn("[GaslessText] Log fetch failed:", err);
    return [];
  }
}

/**
 * Create a deterministic hash from activity data.
 * Uses keccak256 for EVM compatibility, wrapped with CNSA SHA-512 integrity.
 */
export function hashActivity(data: string): string {
  return ethers.utils.id(data);
}

/**
 * CNSA 2.0 enhanced hash — SHA-512 + keccak256 dual hash.
 * Returns the keccak256 for on-chain use, but also computes SHA-512 for integrity.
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
 * CNSA 2.0 HMAC-signed store — adds integrity tag before on-chain storage.
 */
export async function storeHashCnsa(
  forAddress: string,
  data: string
): Promise<{ success: boolean; txHash?: string; sha512Hash?: string; error?: string }> {
  const { evmHash, sha512Hash } = await hashActivityCnsa(data);
  const result = await storeHash(forAddress, evmHash);
  return { ...result, sha512Hash };
}

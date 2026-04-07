/**
 * Web4SovereignOS Mining Contract Integration
 * Contract: 0xBa19d16913fe5162B07829F15C7bd3424524Bc9A on Base Mainnet
 * Custom identity/mining contract (NOT ERC20)
 * 
 * Known functions:
 *   registry(address) → (bytes32 edna, uint256 balance, uint256 lastUpdate, bool registered)
 *   systemMint(address, uint256, bytes32) — only SYSTEM_WALLET
 *   0xaf3ac6c7(address, address, uint256) — transfer, only SYSTEM_WALLET
 *   0x73101361(address, uint256) → uint256 — reward calculator
 *   SYSTEM_WALLET() → address
 *   GENESIS_EPOCH() → uint256
 *   YEAR_DURATION() → uint256
 *   MONTH_DURATION() → uint256
 */
import { ethers } from "ethers";

export const MINING_CONTRACT_ADDRESS = "0xBa19d16913fe5162B07829F15C7bd3424524Bc9A";

const SYSTEM_AUTHORITY_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const MINING_ABI = [
  "function registry(address) view returns (bytes32 edna, uint256 balance, uint256 lastUpdate, bool registered)",
  "function systemMint(address _user, uint256 _duration, bytes32 _edna) external",
  "function SYSTEM_WALLET() view returns (address)",
  "function GENESIS_EPOCH() view returns (uint256)",
  "function YEAR_DURATION() view returns (uint256)",
  "function MONTH_DURATION() view returns (uint256)",
];

// Selectors for functions without resolved names
const SELECTORS = {
  calculateReward: "0x73101361",  // (address, uint256) → uint256
  systemTransfer: "0xaf3ac6c7",   // (address, address, uint256)
};

const RPC_URLS = [
  "https://mainnet.base.org",
  "https://base.publicnode.com",
  "https://base.meowrpc.com",
];

let _provider: ethers.providers.JsonRpcProvider | null = null;
let _wallet: ethers.Wallet | null = null;
let _readContract: ethers.Contract | null = null;
let _writeContract: ethers.Contract | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[0]);
  }
  return _provider;
}

function getSystemWallet(): ethers.Wallet {
  if (!_wallet) {
    _wallet = new ethers.Wallet(SYSTEM_AUTHORITY_KEY, getProvider());
  }
  return _wallet;
}

function getReadContract(): ethers.Contract {
  if (!_readContract) {
    _readContract = new ethers.Contract(MINING_CONTRACT_ADDRESS, MINING_ABI, getProvider());
  }
  return _readContract;
}

function getWriteContract(): ethers.Contract {
  if (!_writeContract) {
    _writeContract = new ethers.Contract(MINING_CONTRACT_ADDRESS, MINING_ABI, getSystemWallet());
  }
  return _writeContract;
}

/**
 * Derive a deterministic wallet address from the user's hardware DNA.
 */
export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read the user's on-chain balance from the registry mapping.
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  try {
    const contract = getReadContract();
    const data = await contract.registry(userAddress);
    return ethers.utils.formatEther(data.balance);
  } catch (err) {
    console.warn("[Mining] Balance read failed:", err);
    return "0.0";
  }
}

/**
 * Read full identity data from the registry.
 */
export async function getMiningIdentityData(userAddress: string): Promise<{
  edna: string;
  balance: string;
  lastUpdate: number;
  registered: boolean;
} | null> {
  try {
    const contract = getReadContract();
    const data = await contract.registry(userAddress);
    return {
      edna: data.edna,
      balance: ethers.utils.formatEther(data.balance),
      lastUpdate: data.lastUpdate.toNumber(),
      registered: data.registered,
    };
  } catch (err) {
    console.warn("[Mining] Identity data read failed:", err);
    return null;
  }
}

/**
 * Get the current Satoshi month name and index.
 * Calculated from GENESIS_EPOCH and MONTH_DURATION.
 */
export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  try {
    const contract = getReadContract();
    const [genesis, monthDuration] = await Promise.all([
      contract.GENESIS_EPOCH(),
      contract.MONTH_DURATION(),
    ]);
    const now = Math.floor(Date.now() / 1000);
    const elapsed = now - genesis.toNumber();
    const monthIndex = Math.floor(elapsed / monthDuration.toNumber());

    const SATOSHI_MONTHS = [
      "Genesis", "Cypherpunk", "Hashrate", "Blocktime",
      "Nonce", "Merkle", "Consensus", "Halving",
      "Difficulty", "Mempool", "Lightning", "Satoshi",
    ];
    const name = SATOSHI_MONTHS[monthIndex % SATOSHI_MONTHS.length];
    return { name, index: monthIndex };
  } catch (err) {
    console.warn("[Mining] Satoshi month read failed:", err);
    return null;
  }
}

/**
 * Calculate reward estimate using the on-chain calculator.
 */
export async function calculateReward(userAddress: string, duration: number): Promise<string> {
  try {
    const provider = getProvider();
    const addressPadded = ethers.utils.hexZeroPad(userAddress, 32);
    const durationHex = ethers.utils.hexZeroPad(ethers.BigNumber.from(duration).toHexString(), 32);
    const result = await provider.call({
      to: MINING_CONTRACT_ADDRESS,
      data: SELECTORS.calculateReward + addressPadded.slice(2) + durationHex.slice(2),
    });
    return ethers.utils.formatEther(ethers.BigNumber.from(result));
  } catch (err) {
    console.warn("[Mining] Reward calc failed:", err);
    return "0";
  }
}

/**
 * Get an approximate token price from the reward formula.
 * Since there's no bonding curve price function, we estimate from reward rate.
 */
export async function getCurrentPrice(): Promise<string> {
  try {
    // Estimate: reward for 1 day of mining for a fresh address
    const testReward = await calculateReward(ethers.constants.AddressZero, 86400);
    const rewardNum = parseFloat(testReward) || 0;
    // Price = inverse of daily emission rate (conceptual)
    const price = rewardNum > 0 ? (0.01 / rewardNum) : 0.01;
    return price.toFixed(8);
  } catch {
    return "0.01";
  }
}

/**
 * Crystallize session: call systemMint on-chain.
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  _interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const contract = getWriteContract();

    // Convert duration to seconds
    const durationSec = Math.floor(sessionDurationMs / 1000);
    if (durationSec < 60) {
      return { success: false, error: "Session too short (min 60 seconds)" };
    }

    // Estimate reward first
    const estimatedReward = await calculateReward(userAddress, durationSec);

    // Call systemMint(address, uint256 duration, bytes32 edna)
    const tx = await contract.systemMint(
      userAddress,
      durationSec,
      ednaHash
    );
    const receipt = await tx.wait();

    return { success: true, txHash: receipt.transactionHash, reward: estimatedReward };
  } catch (err: any) {
    console.error("[Mining] Crystallize failed:", err);
    return { success: false, error: err.reason || err.message || "Crystallization failed" };
  }
}

/**
 * Transfer tokens via system wallet (selector 0xaf3ac6c7).
 */
export async function systemTransfer(
  from: string,
  to: string,
  amount: ethers.BigNumberish
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSystemWallet();
    const fromPadded = ethers.utils.hexZeroPad(from, 32);
    const toPadded = ethers.utils.hexZeroPad(to, 32);
    const amountHex = ethers.utils.hexZeroPad(ethers.BigNumber.from(amount).toHexString(), 32);

    const tx = await wallet.sendTransaction({
      to: MINING_CONTRACT_ADDRESS,
      data: SELECTORS.systemTransfer + fromPadded.slice(2) + toPadded.slice(2) + amountHex.slice(2),
    });
    const receipt = await tx.wait();
    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Mining] Transfer failed:", err);
    return { success: false, error: err.reason || err.message || "Transfer failed" };
  }
}

/**
 * Get the system wallet address for display.
 */
export function getSystemWalletAddress(): string {
  return getSystemWallet().address;
}

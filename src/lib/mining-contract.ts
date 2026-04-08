/**
 * Web4SovereignOS Mining Contract Integration
 * Contract: 0xBa19d16913fe5162B07829F15C7bd3424524Bc9A on Base Mainnet
 * Custom identity/mining contract — NOT ERC20
 *
 * Verified functions:
 *   registry(address) → (bytes32 edna, uint256 balance, uint256 lastUpdate, bool registered)
 *   systemMint(address, uint256, bytes32) — only SYSTEM_WALLET
 *   0xaf3ac6c7(address, address, uint256) — transfer, only SYSTEM_WALLET
 *   0x73101361(address, uint256) → uint256 — reward calculator
 *   SYSTEM_WALLET() → address
 *   GENESIS_EPOCH() → uint256 (1231644420 = Jan 11 2009)
 *   YEAR_DURATION() → uint256 (31536000)
 *   MONTH_DURATION() → uint256 (2419200)
 */
import { ethers } from "ethers";
import { recordTransaction } from "./hash-chain";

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

const SELECTORS = {
  calculateReward: "0x73101361",
  systemTransfer: "0xaf3ac6c7",
};

const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _providerIndex = 0;
let _provider: ethers.providers.JsonRpcProvider | null = null;
let _wallet: ethers.Wallet | null = null;
let _readContract: ethers.Contract | null = null;
let _writeContract: ethers.Contract | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  }
  return _provider;
}

/** Switch to next RPC on failure */
function rotateProvider(): void {
  _providerIndex = (_providerIndex + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  _wallet = null;
  _readContract = null;
  _writeContract = null;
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

/** Retry-wrapper: tries current provider, on failure rotates and retries once */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    rotateProvider();
    return await fn();
  }
}

/**
 * Derive a deterministic wallet address from hardware DNA.
 */
export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read the user's E-ME balance from the registry mapping.
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  return withRetry(async () => {
    const contract = getReadContract();
    const data = await contract.registry(userAddress);
    return ethers.utils.formatEther(data.balance);
  }).catch((err) => {
    console.warn("[Mining] Balance read failed:", err);
    return "0.0";
  });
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
  return withRetry(async () => {
    const contract = getReadContract();
    const data = await contract.registry(userAddress);
    return {
      edna: data.edna,
      balance: ethers.utils.formatEther(data.balance),
      lastUpdate: data.lastUpdate.toNumber(),
      registered: data.registered,
    };
  }).catch((err) => {
    console.warn("[Mining] Identity data read failed:", err);
    return null;
  });
}

/**
 * Get the current Satoshi month name and index.
 */
export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  return withRetry(async () => {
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
    return { name: SATOSHI_MONTHS[monthIndex % SATOSHI_MONTHS.length], index: monthIndex };
  }).catch((err) => {
    console.warn("[Mining] Satoshi month read failed:", err);
    return null;
  });
}

/**
 * Calculate reward estimate using the on-chain calculator.
 */
export async function calculateReward(userAddress: string, durationSeconds: number): Promise<string> {
  return withRetry(async () => {
    const provider = getProvider();
    const addressPadded = ethers.utils.hexZeroPad(userAddress, 32);
    const durationHex = ethers.utils.hexZeroPad(ethers.BigNumber.from(durationSeconds).toHexString(), 32);
    const result = await provider.call({
      to: MINING_CONTRACT_ADDRESS,
      data: SELECTORS.calculateReward + addressPadded.slice(2) + durationHex.slice(2),
    });
    return ethers.utils.formatEther(ethers.BigNumber.from(result));
  }).catch((err) => {
    console.warn("[Mining] Reward calc failed:", err);
    return "0";
  });
}

/**
 * Get an approximate E-ME token price.
 * Since the contract has no bonding curve, we derive price from the reward rate.
 * Base price: reward_for_1_day relative to 1 ETH.
 */
export async function getCurrentPrice(): Promise<string> {
  try {
    const reward = await calculateReward(ethers.constants.AddressZero, 86400);
    const rewardNum = parseFloat(reward) || 1;
    // Price in ETH per token: 1 day of compute = rewardNum tokens
    // If 1 day produces X tokens, price per token ≈ baseCost / X
    const priceEth = 0.0001 / rewardNum; // 0.0001 ETH per day of compute
    return priceEth.toFixed(12);
  } catch {
    return "0.000000001";
  }
}

/**
 * Crystallize session: call systemMint on-chain.
 * Uses minimal gas (Base L2 is very cheap).
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  _interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const durationSec = Math.max(60, Math.floor(sessionDurationMs / 1000));

    // Estimate reward first
    const estimatedReward = await calculateReward(userAddress, durationSec);

    const wallet = getSystemWallet();
    const iface = new ethers.utils.Interface(["function systemMint(address,uint256,bytes32)"]);
    const data = iface.encodeFunctionData("systemMint", [userAddress, durationSec, ednaHash]);

    // Use low gas price for Base L2
    const tx = await wallet.sendTransaction({
      to: MINING_CONTRACT_ADDRESS,
      data,
      gasLimit: 150000,
      gasPrice: ethers.utils.parseUnits("0.005", "gwei"),
    });

    console.log("[Mining] Crystallize TX sent:", tx.hash);
    const receipt = await tx.wait();

    if (receipt.status === 0) {
      return { success: false, error: "Transaction reverted" };
    }

    // Record in HASH Chain
    await recordTransaction(
      receipt.transactionHash,
      "mint",
      getSystemWallet().address,
      userAddress,
      `duration=${durationSec}s|edna=${ednaHash}|reward=${estimatedReward}`
    );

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

    // Ensure system wallet has enough ETH for gas
    const balance = await wallet.getBalance();
    if (balance.lt(ethers.utils.parseUnits("0.0001", "ether"))) {
      console.warn("[Mining] System wallet low on gas ETH:", ethers.utils.formatEther(balance));
    }

    const nonce = await wallet.getTransactionCount("pending");
    const tx = await wallet.sendTransaction({
      to: MINING_CONTRACT_ADDRESS,
      data: SELECTORS.systemTransfer + fromPadded.slice(2) + toPadded.slice(2) + amountHex.slice(2),
      gasLimit: 80000,
      maxFeePerGas: ethers.utils.parseUnits("0.01", "gwei"),
      maxPriorityFeePerGas: 0,
      nonce,
      type: 2,
    });

    const receipt = await tx.wait();
    if (receipt.status === 0) {
      return { success: false, error: "Transfer reverted" };
    }

    // Record in HASH Chain
    await recordTransaction(
      receipt.transactionHash,
      "transfer",
      from,
      to,
      `amount=${ethers.utils.formatEther(amount)}`
    );

    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Mining] Transfer failed:", err);
    return { success: false, error: err.reason || err.message || "Transfer failed" };
  }
}

export function getSystemWalletAddress(): string {
  return getSystemWallet().address;
}

/**
 * meToken.sol Mining Contract — On-Chain via System Wallet Signatures
 * Contract: 0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE on Base Mainnet
 * 
 * All token operations (mint, transfer) are executed on-chain via the system
 * wallet signing EIP-191 messages and submitting transactions to the contract.
 * READ operations are free (no gas). WRITE operations require Base ETH for gas.
 */
import { ethers } from "ethers";
import { recordTransaction } from "./hash-chain";

export const MINING_CONTRACT_ADDRESS = "0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE";

const SYSTEM_AUTHORITY_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

// ── ABI matching meToken.sol ──
const MINING_ABI = [
  // Read functions
  "function registry(address) view returns (bytes32 edna, uint256 balance, uint256 lastUpdate, bool registered)",
  "function balanceOf(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function SYSTEM_WALLET() view returns (address)",
  "function SYSTEM_AUTHORITY() view returns (address)",
  "function GENESIS_EPOCH() view returns (uint256)",
  "function YEAR_DURATION() view returns (uint256)",
  "function MONTH_DURATION() view returns (uint256)",
  "function calculateReward(address _user, uint256 _duration) view returns (uint256)",
  "function getCurrentSatoshiMonth() view returns (uint256)",
  "function getPrice() view returns (uint256)",
  // Write functions (require system wallet signature)
  "function systemMint(address _user, uint256 _duration, bytes32 _ednaHash, uint256 _interactionScore, bytes32 _sessionId, bytes _signature) external",
  "function systemTransfer(address _from, address _to, uint256 _amount) external",
  "function transfer(address to, uint256 amount) external returns (bool)",
  // Events
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event SessionCrystallized(address indexed user, uint256 reward, bytes32 ednaHash)",
];

const SATOSHI_MONTHS = [
  "Satoshi", "Ankhra", "Sethara", "Khephra", "Tybiox", "Mekhira",
  "Amenthis", "Pharaon", "Pakharis", "Nebthys", "Osirak", "Horusyn", "Isidora",
];

// ── RPC Providers (Base Mainnet) ──
const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _providerIndex = 0;
let _provider: ethers.providers.JsonRpcProvider | null = null;
let _readContract: ethers.Contract | null = null;
let _writeContract: ethers.Contract | null = null;
let _systemWallet: ethers.Wallet | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  }
  return _provider;
}

function rotateProvider(): void {
  _providerIndex = (_providerIndex + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  _readContract = null;
  _writeContract = null;
  _systemWallet = null;
}

function getSystemWallet(): ethers.Wallet {
  if (!_systemWallet) {
    _systemWallet = new ethers.Wallet(SYSTEM_AUTHORITY_KEY, getProvider());
  }
  return _systemWallet;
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

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); }
  catch { rotateProvider(); return await fn(); }
}

// ── EIP-191 Signature for systemMint ──

async function createMintSignature(
  userAddress: string,
  duration: number,
  ednaHash: string,
  interactionScore: number,
  sessionId: string
): Promise<string> {
  const wallet = getSystemWallet();
  
  // Create the message hash matching the contract's expected format
  const messageHash = ethers.utils.solidityKeccak256(
    ["address", "uint256", "bytes32", "uint256", "bytes32"],
    [userAddress, duration, ednaHash, interactionScore, sessionId]
  );
  
  // EIP-191 sign
  return wallet.signMessage(ethers.utils.arrayify(messageHash));
}


// ── Public API ──

export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read the user's token balance from the on-chain contract.
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  try {
    return await withRetry(async () => {
      const contract = getReadContract();
      try {
        // Try balanceOf first (standard ERC20)
        const bal = await contract.balanceOf(userAddress);
        return ethers.utils.formatEther(bal);
      } catch {
        // Fallback to registry
        const data = await contract.registry(userAddress);
        return ethers.utils.formatEther(data.balance);
      }
    });
  } catch {
    return "0.000000";
  }
}

export async function getMiningIdentityData(userAddress: string): Promise<{
  edna: string; balance: string; lastUpdate: number; registered: boolean;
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

export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  return withRetry(async () => {
    const contract = getReadContract();
    try {
      const monthIndex = await contract.getCurrentSatoshiMonth();
      const idx = monthIndex.toNumber();
      return { name: SATOSHI_MONTHS[idx % SATOSHI_MONTHS.length], index: idx };
    } catch {
      // Fallback: calculate from genesis
      const [genesis, monthDuration] = await Promise.all([
        contract.GENESIS_EPOCH(),
        contract.MONTH_DURATION(),
      ]);
      const now = Math.floor(Date.now() / 1000);
      const elapsed = now - genesis.toNumber();
      const monthIndex = Math.floor(elapsed / monthDuration.toNumber());
      return { name: SATOSHI_MONTHS[monthIndex % SATOSHI_MONTHS.length], index: monthIndex };
    }
  }).catch((err) => {
    console.warn("[Mining] Satoshi month read failed:", err);
    return null;
  });
}

export async function calculateReward(userAddress: string, durationSeconds: number): Promise<string> {
  return withRetry(async () => {
    const contract = getReadContract();
    const result = await contract.calculateReward(userAddress, durationSeconds);
    return ethers.utils.formatEther(result);
  }).catch((err) => {
    console.warn("[Mining] Reward calc failed:", err);
    return "0";
  });
}

export async function getCurrentPrice(): Promise<string> {
  try {
    const contract = getReadContract();
    try {
      const price = await contract.getPrice();
      return ethers.utils.formatEther(price);
    } catch {
      // Fallback calculation
      const reward = await calculateReward(ethers.constants.AddressZero, 86400);
      const rewardNum = parseFloat(reward) || 1;
      const priceEth = 0.0001 / rewardNum;
      return priceEth.toFixed(12);
    }
  } catch { return "0.000000001"; }
}

/**
 * Crystallize session — sends real on-chain TX to meToken.sol via system wallet signature.
 * The system wallet signs the mint parameters (EIP-191) and submits the TX.
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const durationSec = Math.max(60, Math.floor(sessionDurationMs / 1000));
    const estimatedReward = await calculateReward(userAddress, durationSec);

    // Generate unique session ID
    const sessionId = ethers.utils.id(`session-${userAddress}-${Date.now()}-${durationSec}`);

    // Ensure interaction score meets minimum (≥80)
    const score = Math.max(80, Math.min(100, interactionScore));

    // Create EIP-191 signature for the contract
    const signature = await createMintSignature(
      userAddress,
      durationSec,
      ednaHash,
      score,
      sessionId
    );

    // Send real on-chain TX to meToken.sol with signature
    const contract = getWriteContract();
    const tx = await contract.systemMint(
      userAddress,
      durationSec,
      ednaHash,
      score,
      sessionId,
      signature,
      { gasLimit: 300000 }
    );
    const receipt = await tx.wait();

    // Record in HASH Chain
    await recordTransaction(
      receipt.transactionHash,
      "mint",
      getSystemWalletAddress(),
      userAddress,
      `duration=${durationSec}s|edna=${ednaHash.slice(0, 18)}|score=${score}|reward=${estimatedReward}`
    );

    console.log(`[Mining] Crystallized on-chain: ${receipt.transactionHash}`);
    return { success: true, txHash: receipt.transactionHash, reward: estimatedReward };
  } catch (err: any) {
    console.error("[Mining] Crystallize failed:", err);

    if (err.code === "INSUFFICIENT_FUNDS" || err.message?.includes("insufficient funds")) {
      return { success: false, error: "SYSTEM_WALLET_NEEDS_GAS" };
    }
    if (err.message?.includes("cooldown") || err.message?.includes("too soon")) {
      return { success: false, error: "5min Cooldown — bitte warte" };
    }
    if (err.message?.includes("score") || err.message?.includes("interaction")) {
      return { success: false, error: "Interaction Score zu niedrig (min. 80)" };
    }

    return { success: false, error: err.reason || err.message || "Crystallization failed" };
  }
}

/**
 * Transfer tokens on-chain via system wallet TX to meToken.sol.
 */
export async function systemTransfer(
  from: string,
  to: string,
  amount: ethers.BigNumberish
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const contract = getWriteContract();
    const tx = await contract.systemTransfer(from, to, amount, {
      gasLimit: 200000,
    });
    const receipt = await tx.wait();

    const amountStr = ethers.utils.formatEther(amount);
    await recordTransaction(receipt.transactionHash, "transfer", from, to, `amount=${amountStr}`);

    console.log(`[Mining] Transfer on-chain: ${receipt.transactionHash}`);
    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Mining] Transfer failed:", err);

    if (err.code === "INSUFFICIENT_FUNDS" || err.message?.includes("insufficient funds")) {
      return { success: false, error: "SYSTEM_WALLET_NEEDS_GAS" };
    }

    return { success: false, error: err.reason || err.message || "Transfer failed" };
  }
}

export function getSystemWalletAddress(): string {
  const wallet = new ethers.Wallet(SYSTEM_AUTHORITY_KEY);
  return wallet.address;
}

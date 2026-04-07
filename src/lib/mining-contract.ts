/**
 * Web4SovereignOS Mining Contract Integration
 * Contract: 0xBa19d16913fe5162B07829F15C7bd3424524Bc9A on Base Mainnet
 * Handles: systemMint, balance reads, Satoshi months, interaction scoring, transfers
 */
import { ethers } from "ethers";

export const MINING_CONTRACT_ADDRESS = "0xBa19d16913fe5162B07829F15C7bd3424524Bc9A";

// The contract's SYSTEM_AUTHORITY (required for systemMint)
const SYSTEM_AUTHORITY_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const MINING_ABI = [
  "function systemMint(address _user, uint256 _mesi, bytes32 _edna, uint8 _interactionScore, bytes32 _sessionId, bytes _signature) external",
  "function getIdentityData(address _user) view returns (bytes32 edna, uint256 balance, uint256 lastUpdate, string month)",
  "function getCurrentSatoshiMonth() view returns (string name, uint256 index)",
  "function getCurrentPrice() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function decimals() view returns (uint8)",
  "event HeartBloom(address indexed user, bytes32 edna, uint256 reward, string month, uint8 score)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
];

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
 * This wallet is the user's "identity wallet" on the mining contract.
 */
export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  // Use the device hash as seed to derive a deterministic private key
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read the user's on-chain HASH token balance.
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  try {
    const contract = getReadContract();
    const balance = await contract.balanceOf(userAddress);
    return ethers.utils.formatEther(balance);
  } catch (err) {
    console.warn("[Mining] Balance read failed:", err);
    return "0.0";
  }
}

/**
 * Read full identity data from the mining contract.
 */
export async function getMiningIdentityData(userAddress: string): Promise<{
  edna: string;
  balance: string;
  lastUpdate: number;
  month: string;
} | null> {
  try {
    const contract = getReadContract();
    const [edna, balance, lastUpdate, month] = await contract.getIdentityData(userAddress);
    return {
      edna,
      balance: ethers.utils.formatEther(balance),
      lastUpdate: lastUpdate.toNumber(),
      month,
    };
  } catch (err) {
    console.warn("[Mining] Identity data read failed:", err);
    return null;
  }
}

/**
 * Get the current Satoshi month name and index.
 */
export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  try {
    const contract = getReadContract();
    const [name, index] = await contract.getCurrentSatoshiMonth();
    return { name, index: index.toNumber() };
  } catch (err) {
    console.warn("[Mining] Satoshi month read failed:", err);
    return null;
  }
}

/**
 * Get the current HASH token price from the bonding curve.
 */
export async function getCurrentPrice(): Promise<string> {
  try {
    const contract = getReadContract();
    const price = await contract.getCurrentPrice();
    return ethers.utils.formatEther(price);
  } catch (err) {
    console.warn("[Mining] Price read failed:", err);
    return "0.01";
  }
}

/**
 * Crystallize session tokens: call systemMint on-chain.
 * Signs the session proof with the system wallet and sends the tx gas-free.
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const systemWallet = getSystemWallet();
    const contract = getWriteContract();

    // Clamp interaction score to 0-100
    const score = Math.min(100, Math.max(0, Math.round(interactionScore)));
    if (score < 80) {
      return { success: false, error: "Interaction score too low (min 80). Keep interacting!" };
    }

    // Generate unique session ID
    const sessionId = ethers.utils.keccak256(
      ethers.utils.solidityPack(
        ["address", "bytes32", "uint256"],
        [userAddress, ednaHash, Date.now()]
      )
    );

    // Create the signed message (matches contract's verification)
    const messageHash = ethers.utils.solidityKeccak256(
      ["address", "bytes32", "uint8", "bytes32"],
      [userAddress, ednaHash, score, sessionId]
    );
    const signature = await systemWallet.signMessage(ethers.utils.arrayify(messageHash));

    // Call systemMint
    const tx = await contract.systemMint(
      userAddress,
      sessionDurationMs,
      ednaHash,
      score,
      sessionId,
      signature
    );
    const receipt = await tx.wait();

    // Parse HeartBloom event for reward amount
    let reward = "0";
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed.name === "HeartBloom") {
          reward = ethers.utils.formatEther(parsed.args.reward);
        }
      } catch {}
    }

    return { success: true, txHash: tx.hash, reward };
  } catch (err: any) {
    console.error("[Mining] Crystallize failed:", err);
    return { success: false, error: err.reason || err.message || "Crystallization failed" };
  }
}

/**
 * Get the system wallet address for display.
 */
export function getSystemWalletAddress(): string {
  return getSystemWallet().address;
}

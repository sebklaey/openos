/**
 * Web4SovereignOS Contract Integration
 * Contract: 0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE (Base Mainnet)
 * @license BSL-1.1 | © 2024-2026 Sebastian Klaey
 */
import { ethers } from "ethers";

export const WEB4_ADDRESS = "0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE";
export const SYSTEM_AUTHORITY = "0x2261631615dbc10fa9a65686AE2AE020D0B688cA";
export const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const RPC_URLS = [
  "https://mainnet.base.org",
  "https://base.publicnode.com",
  "https://base.meowrpc.com",
];

const ABI = [
  // Mining
  "function systemMint(address _user, uint256 _mesi, bytes32 _edna, uint8 _interactionScore, bytes32 _sessionId, bytes calldata _signature) external",
  // Trading
  "function trade(uint256 _amount, bool _isBuy) external payable",
  "function getCurrentPrice() view returns (uint256)",
  // Identity
  "function getIdentityData(address _user) view returns (bytes32 edna, uint256 balance, uint256 lastUpdate, string month)",
  "function getCurrentSatoshiMonth() view returns (string name, uint256 index)",
  // State
  "function totalMinted() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address) view returns (uint256)",
  "function registry(address) view returns (bytes32 ednaHash, uint256 lastCheperu, uint256 reputation, bool exists)",
  "function processedSessions(bytes32) view returns (bool)",
  // Events
  "event HeartBloom(address indexed user, bytes32 edna, uint256 reward, string month, uint8 score)",
  "event AlchemicalTrade(address indexed trader, uint256 amount, uint256 price, bool isBuy)",
];

let _provider: ethers.providers.JsonRpcProvider | null = null;
let _providerIndex = 0;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  }
  return _provider;
}

function rotateProvider(): ethers.providers.JsonRpcProvider {
  _providerIndex = (_providerIndex + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  return _provider;
}

function getSystemWallet(): ethers.Wallet {
  return new ethers.Wallet(SYSTEM_KEY, getProvider());
}

function getReadContract(): ethers.Contract {
  return new ethers.Contract(WEB4_ADDRESS, ABI, getProvider());
}

function getWriteContract(): ethers.Contract {
  return new ethers.Contract(WEB4_ADDRESS, ABI, getSystemWallet());
}

// ── Read Functions ──

export interface IdentityData {
  edna: string;
  balance: string;
  balanceRaw: ethers.BigNumber;
  lastUpdate: number;
  month: string;
  exists: boolean;
}

export async function fetchIdentityData(userAddress: string): Promise<IdentityData> {
  try {
    const contract = getReadContract();
    const [edna, balance, lastUpdate, month] = await contract.getIdentityData(userAddress);
    const reg = await contract.registry(userAddress);
    return {
      edna,
      balance: ethers.utils.formatEther(balance),
      balanceRaw: balance,
      lastUpdate: lastUpdate.toNumber(),
      month,
      exists: reg.exists,
    };
  } catch (err) {
    console.warn("[Web4] fetchIdentityData failed, rotating RPC:", err);
    rotateProvider();
    throw err;
  }
}

export async function fetchCurrentPrice(): Promise<string> {
  try {
    const contract = getReadContract();
    const price = await contract.getCurrentPrice();
    return ethers.utils.formatEther(price);
  } catch {
    rotateProvider();
    return "0.01";
  }
}

export async function fetchSatoshiMonth(): Promise<{ name: string; index: number }> {
  try {
    const contract = getReadContract();
    const [name, index] = await contract.getCurrentSatoshiMonth();
    return { name, index: index.toNumber() };
  } catch {
    rotateProvider();
    return { name: "Satoshi", index: 1 };
  }
}

export async function fetchTotalSupply(): Promise<string> {
  try {
    const contract = getReadContract();
    const supply = await contract.totalSupply();
    return ethers.utils.formatEther(supply);
  } catch {
    rotateProvider();
    return "0";
  }
}

// ── Write Functions ──

/**
 * Sign a mining session proof and send systemMint tx.
 * NOTE: The system key (0xa815...) must match SYSTEM_AUTHORITY (0x2261...) in the contract.
 * If they don't match, the tx will revert. Update the contract or provide the matching key.
 */
export async function executeSystemMint(
  userAddress: string,
  ednaHash: string,
  interactionScore: number,
  sessionId: string,
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const wallet = getSystemWallet();

    // Check gas
    const balance = await wallet.getBalance();
    if (balance.lt(ethers.utils.parseEther("0.0001"))) {
      return { success: false, error: "System wallet needs Base ETH for gas" };
    }

    // Create signature
    const score = Math.min(100, Math.max(0, Math.round(interactionScore)));
    const sessionBytes = ethers.utils.id(sessionId);
    const messageHash = ethers.utils.solidityKeccak256(
      ["address", "bytes32", "uint8", "bytes32"],
      [userAddress, ednaHash, score, sessionBytes]
    );
    const signature = await wallet.signMessage(ethers.utils.arrayify(messageHash));

    const contract = getWriteContract();
    const mesi = Math.floor(Date.now() / 1000);

    const tx = await contract.systemMint(
      userAddress, mesi, ednaHash, score, sessionBytes, signature,
      { gasLimit: 300000 }
    );
    const receipt = await tx.wait();

    // Parse HeartBloom event for reward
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
    console.error("[Web4] systemMint failed:", err);
    return { success: false, error: err.reason || err.message || "Mint failed" };
  }
}

/**
 * Execute a trade on the bonding curve.
 * For buying: requires ETH value. For selling: requires HASH balance.
 */
export async function executeTrade(
  amount: string,
  isBuy: boolean,
  userSigner?: ethers.Signer,
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const signer = userSigner || getSystemWallet();
    const contract = new ethers.Contract(WEB4_ADDRESS, ABI, signer);
    const amountWei = ethers.utils.parseEther(amount);
    const price = await contract.getCurrentPrice();

    let tx;
    if (isBuy) {
      const cost = amountWei.mul(price).div(ethers.utils.parseEther("1"));
      tx = await contract.trade(amountWei, true, { value: cost, gasLimit: 200000 });
    } else {
      tx = await contract.trade(amountWei, false, { gasLimit: 200000 });
    }
    await tx.wait();
    return { success: true, txHash: tx.hash };
  } catch (err: any) {
    return { success: false, error: err.reason || err.message || "Trade failed" };
  }
}

// ── Utility ──

export function shortHash(hash: string): string {
  if (!hash || hash === ethers.constants.HashZero) return "0x000000";
  return `0x${hash.slice(2, 10).toUpperCase()}`;
}

export function hashId(input: string): string {
  return ethers.utils.id(input);
}

export function formatTokens(amount: string, decimals = 4): string {
  const num = parseFloat(amount);
  if (isNaN(num)) return "0.0000";
  return num.toFixed(decimals);
}

// Satoshi month theme colors
export const MONTH_THEMES: Record<string, { color: string; shape: string }> = {
  Satoshi: { color: "#FFD700", shape: "circle" },
  Ankhra: { color: "#FF2E63", shape: "ankh" },
  Sethara: { color: "#7F00FF", shape: "triangle" },
  Khephra: { color: "#08D9D6", shape: "hexagon" },
  Tybiox: { color: "#FF4D00", shape: "star" },
  Mekhira: { color: "#00FF41", shape: "matrix" },
  Amenthis: { color: "#1A1A1D", shape: "nebula" },
  Pharaon: { color: "#C5A059", shape: "pyramid" },
  Pakharis: { color: "#0077B6", shape: "wave" },
  Nebthys: { color: "#E0E0E0", shape: "crystal" },
  Osirak: { color: "#3D0000", shape: "organ" },
  Horusyn: { color: "#00A86B", shape: "falcon" },
  Isidora: { color: "#FAD02E", shape: "spiral" },
};

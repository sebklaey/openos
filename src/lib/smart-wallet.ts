/**
 * Smart Wallet — Deterministic Ethereum Wallet from EDNA Identity
 * 
 * Derives a real Ethereum wallet (private key) from the EDNA identity hash.
 * The wallet is deterministic: same identity → same wallet address, always.
 * Works on Base L2 for low gas fees.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";

// ── Base Chain Config ──
const BASE_RPC = "https://mainnet.base.org";
const BASE_CHAIN_ID = 8453;

export interface SmartWalletData {
  address: string;
  identityHash: string;
  createdAt: number;
  chainId: number;
  network: string;
}

const WALLET_STORAGE_KEY = "openos_smart_wallet";

// ── Provider (lazy singleton) ──
let _provider: ethers.providers.JsonRpcProvider | null = null;

export function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(BASE_RPC, {
      chainId: BASE_CHAIN_ID,
      name: "base",
    });
  }
  return _provider;
}

// ── Wallet derivation ──

/**
 * Derive a deterministic private key from the EDNA identity hash.
 * Uses keccak256(abi.encodePacked("openos-smart-wallet-v1", identityHash))
 */
export function derivePrivateKey(identityHash: string): string {
  return ethers.utils.keccak256(
    ethers.utils.solidityPack(
      ["string", "bytes32"],
      ["openos-smart-wallet-v1", ethers.utils.id(identityHash)]
    )
  );
}

/**
 * Create or restore wallet from EDNA identity hash.
 * Deterministic — same identity always produces same wallet.
 */
export function createSmartWallet(identityHash: string): {
  wallet: ethers.Wallet;
  data: SmartWalletData;
  isNew: boolean;
} {
  const pk = derivePrivateKey(identityHash);
  const wallet = new ethers.Wallet(pk, getProvider());

  // Check if already stored
  const existing = loadWalletData();
  if (existing && existing.address === wallet.address) {
    return { wallet, data: existing, isNew: false };
  }

  const data: SmartWalletData = {
    address: wallet.address,
    identityHash,
    createdAt: Date.now(),
    chainId: BASE_CHAIN_ID,
    network: "base",
  };
  saveWalletData(data);
  console.log(`[SmartWallet] Created: ${wallet.address}`);
  return { wallet, data, isNew: true };
}

/**
 * Get the wallet instance (requires identity hash).
 */
export function getSmartWallet(identityHash: string): ethers.Wallet {
  const pk = derivePrivateKey(identityHash);
  return new ethers.Wallet(pk, getProvider());
}

// ── Storage ──

function saveWalletData(data: SmartWalletData) {
  try {
    localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(data));
  } catch {}
}

export function loadWalletData(): SmartWalletData | null {
  try {
    const raw = localStorage.getItem(WALLET_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function hasSmartWallet(): boolean {
  return !!loadWalletData();
}

// ── On-Chain Operations ──

/**
 * Get native ETH balance on Base
 */
export async function getEthBalance(address: string): Promise<string> {
  try {
    const provider = getProvider();
    const balance = await provider.getBalance(address);
    return ethers.utils.formatEther(balance);
  } catch {
    return "0.0";
  }
}

/**
 * Get ERC-20 token balance
 */
export async function getTokenBalance(
  tokenAddress: string,
  walletAddress: string
): Promise<{ balance: string; symbol: string; decimals: number }> {
  try {
    const provider = getProvider();
    const abi = [
      "function balanceOf(address) view returns (uint256)",
      "function symbol() view returns (string)",
      "function decimals() view returns (uint8)",
    ];
    const contract = new ethers.Contract(tokenAddress, abi, provider);
    const [balance, symbol, decimals] = await Promise.all([
      contract.balanceOf(walletAddress),
      contract.symbol(),
      contract.decimals(),
    ]);
    return {
      balance: ethers.utils.formatUnits(balance, decimals),
      symbol,
      decimals,
    };
  } catch {
    return { balance: "0", symbol: "???", decimals: 18 };
  }
}

/**
 * Send ETH to an address
 */
export async function sendEth(
  identityHash: string,
  to: string,
  amountEth: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSmartWallet(identityHash);
    const tx = await wallet.sendTransaction({
      to,
      value: ethers.utils.parseEther(amountEth),
    });
    const receipt = await tx.wait();
    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    return { success: false, error: err.message || "Transaction failed" };
  }
}

/**
 * Send ERC-20 tokens
 */
export async function sendToken(
  identityHash: string,
  tokenAddress: string,
  to: string,
  amount: string,
  decimals = 18
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSmartWallet(identityHash);
    const abi = ["function transfer(address to, uint256 amount) returns (bool)"];
    const contract = new ethers.Contract(tokenAddress, abi, wallet);
    const tx = await contract.transfer(to, ethers.utils.parseUnits(amount, decimals));
    const receipt = await tx.wait();
    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    return { success: false, error: err.message || "Token transfer failed" };
  }
}

/**
 * Sign a message with the wallet
 */
export async function signMessage(identityHash: string, message: string): Promise<string> {
  const wallet = getSmartWallet(identityHash);
  return wallet.signMessage(message);
}

// ── Popular Base tokens ──
export const BASE_TOKENS = [
  { address: "0x4200000000000000000000000000000000000006", symbol: "WETH", name: "Wrapped Ether", decimals: 18 },
  { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", symbol: "USDC", name: "USD Coin", decimals: 6 },
  { address: "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", symbol: "DAI", name: "Dai Stablecoin", decimals: 18 },
  { address: "0xd9aAEc86B65D86f6A7B5B1b0c42FFA531710b6CA", symbol: "USDbC", name: "USD Base Coin", decimals: 6 },
];

// ── WalletConnect / DApp ──

export interface DAppSession {
  name: string;
  url: string;
  connectedAt: number;
  chainId: number;
}

const DAPP_SESSIONS_KEY = "openos_dapp_sessions";

export function saveDAppSession(session: DAppSession) {
  try {
    const sessions = loadDAppSessions();
    sessions.push(session);
    localStorage.setItem(DAPP_SESSIONS_KEY, JSON.stringify(sessions.slice(-20)));
  } catch {}
}

export function loadDAppSessions(): DAppSession[] {
  try {
    return JSON.parse(localStorage.getItem(DAPP_SESSIONS_KEY) || "[]");
  } catch { return []; }
}

export function removeDAppSession(url: string) {
  try {
    const sessions = loadDAppSessions().filter(s => s.url !== url);
    localStorage.setItem(DAPP_SESSIONS_KEY, JSON.stringify(sessions));
  } catch {}
}

// ── NFT Fetching (via Base public APIs) ──

export interface OwnedNFT {
  contractAddress: string;
  tokenId: string;
  name: string;
  imageUrl: string;
  collectionName: string;
}

/**
 * Fetch NFTs owned by address (uses Alchemy/public API fallback)
 * For MVP, returns empty — real implementation needs an indexer API key
 */
export async function fetchOwnedNFTs(_address: string): Promise<OwnedNFT[]> {
  // NFT indexing requires an API key (Alchemy, Moralis, etc.)
  // Returns empty for now — can be extended with a connector
  return [];
}

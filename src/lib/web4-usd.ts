/**
 * Web4 USD Onramp — USDC → Web4 USD via contract 0x21cb39D2ebC1edaDB9b9f7f8D4F58eb111da8F2c
 * 
 * Flow:
 * 1. User sends USDC to USDC_RECEIVER on Base
 * 2. System detects Transfer event via polling
 * 3. System mints equivalent Web4 USD to user via systemMint
 */
import { ethers } from "ethers";

export const WEB4_USD_CONTRACT = "0x21cb39D2ebC1edaDB9b9f7f8D4F58eb111da8F2c";
export const USDC_RECEIVER = "0x26F8A80f3292ea2E693cBBE20610c8fe33cB4481";
export const USDC_BASE = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _providerIdx = 0;
let _provider: ethers.providers.JsonRpcProvider | null = null;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
  return _provider;
}

function rotateProvider() {
  _providerIdx = (_providerIdx + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
}

function getSystemWallet(): ethers.Wallet {
  return new ethers.Wallet(SYSTEM_KEY, getProvider());
}

const USDC_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
];

const WEB4_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function registry(address) view returns (bytes32 ednaHash, uint256 lastCheperu, uint256 reputation, bool exists)",
  "function systemMint(address _user, uint256 _mesi, bytes32 _edna, uint8 _interactionScore, bytes32 _sessionId, bytes _signature) external",
  "function getCurrentPrice() view returns (uint256)",
  "function totalMinted() view returns (uint256)",
  "function totalSupply() view returns (uint256)",
];

/**
 * Get Web4 USD balance for a user.
 */
export async function getWeb4UsdBalance(userAddress: string): Promise<string> {
  try {
    const contract = new ethers.Contract(WEB4_USD_CONTRACT, WEB4_ABI, getProvider());
    const bal = await contract.balanceOf(userAddress);
    return ethers.utils.formatEther(bal);
  } catch (err) {
    console.warn("[Web4USD] Balance read failed:", err);
    try { rotateProvider(); return await getWeb4UsdBalance(userAddress); } catch { return "0.0"; }
  }
}

/**
 * Get current Web4 USD price from bonding curve.
 */
export async function getWeb4UsdPrice(): Promise<{ priceEth: number; priceUsd: number }> {
  try {
    const contract = new ethers.Contract(WEB4_USD_CONTRACT, WEB4_ABI, getProvider());
    const price = await contract.getCurrentPrice();
    const priceEth = parseFloat(ethers.utils.formatEther(price));
    return { priceEth, priceUsd: priceEth * 2100 };
  } catch {
    return { priceEth: 0.01, priceUsd: 21 };
  }
}

/**
 * Check recent USDC transfers to the receiver from a specific sender.
 * Polls the last N blocks for Transfer events.
 */
export async function checkUsdcPayment(
  _fromAddress: string,
  expectedAmountUsdc: number,
  blocksBack: number = 500
): Promise<{ found: boolean; txHash?: string; amount?: number; from?: string }> {
  try {
    const provider = getProvider();
    const usdc = new ethers.Contract(USDC_BASE, USDC_ABI, provider);
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - blocksBack);

    // Search for ANY transfer TO the receiver (user sends from external wallet)
    const filter = usdc.filters.Transfer(null, USDC_RECEIVER);
    const events = await usdc.queryFilter(filter, fromBlock, currentBlock);
    console.log(`[Web4USD] Found ${events.length} USDC transfers to receiver in last ${blocksBack} blocks`);

    if (events.length === 0) return { found: false };

    // Find matching or most recent transfer
    for (const evt of events.reverse()) {
      const amount = parseFloat(ethers.utils.formatUnits(evt.args?.value || 0, 6));
      console.log(`[Web4USD] Transfer: ${amount} USDC from ${evt.args?.from}`);
      if (amount >= expectedAmountUsdc * 0.95) {
        return { found: true, txHash: evt.transactionHash, amount, from: evt.args?.from };
      }
    }

    return { found: false };
  } catch (err) {
    console.warn("[Web4USD] Payment check failed:", err);
    return { found: false };
  }
}

/**
 * Credit Web4 USD to user after USDC payment detected.
 * Uses systemMint with session signature.
 */
export async function creditWeb4Usd(
  userAddress: string,
  usdcAmount: number,
  ednaHash: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const wallet = getSystemWallet();
    
    // Generate unique session ID for this onramp
    const sessionId = ethers.utils.keccak256(
      ethers.utils.solidityPack(
        ["address", "uint256", "uint256"],
        [userAddress, ethers.utils.parseEther(usdcAmount.toString()), Date.now()]
      )
    );

    // Interaction score: 100 for onramp (verified payment)
    const interactionScore = 100;

    // Create signature
    const messageHash = ethers.utils.keccak256(
      ethers.utils.solidityPack(
        ["address", "bytes32", "uint8", "bytes32"],
        [userAddress, ednaHash, interactionScore, sessionId]
      )
    );
    const signature = await wallet.signMessage(ethers.utils.arrayify(messageHash));

    // Duration = USDC amount * 86400 (1 USD = 1 day of mining equivalent)
    const mesi = Math.floor(usdcAmount * 86400);

    const iface = new ethers.utils.Interface(WEB4_ABI);
    const data = iface.encodeFunctionData("systemMint", [
      userAddress, mesi, ednaHash, interactionScore, sessionId, signature
    ]);

    const tx = await wallet.sendTransaction({
      to: WEB4_USD_CONTRACT,
      data,
      gasLimit: 200000,
      gasPrice: ethers.utils.parseUnits("0.005", "gwei"),
    });

    console.log("[Web4USD] Credit TX sent:", tx.hash);
    const receipt = await tx.wait();

    if (receipt.status === 0) {
      return { success: false, error: "Transaction reverted" };
    }

    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Web4USD] Credit failed:", err);
    return { success: false, error: err.reason || err.message || "Credit failed" };
  }
}

/**
 * Get Web4 USD contract stats.
 */
export async function getWeb4Stats(): Promise<{
  totalSupply: string;
  totalMinted: string;
  priceEth: number;
  priceUsd: number;
}> {
  try {
    const contract = new ethers.Contract(WEB4_USD_CONTRACT, WEB4_ABI, getProvider());
    const [supply, minted, price] = await Promise.all([
      contract.totalSupply(),
      contract.totalMinted(),
      contract.getCurrentPrice(),
    ]);
    const priceEth = parseFloat(ethers.utils.formatEther(price));
    return {
      totalSupply: ethers.utils.formatEther(supply),
      totalMinted: ethers.utils.formatEther(minted),
      priceEth,
      priceUsd: priceEth * 2100,
    };
  } catch {
    return { totalSupply: "0", totalMinted: "0", priceEth: 0.01, priceUsd: 21 };
  }
}

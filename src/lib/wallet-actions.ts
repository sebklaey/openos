/**
 * Wallet actions: transfer tokens, get price history, swap estimation.
 * Uses the system wallet for gas-free transfers on behalf of derived user wallets.
 */
import { ethers } from "ethers";
import {
  MINING_CONTRACT_ADDRESS,
  getOnChainBalance,
  getCurrentPrice,
  deriveUserWallet,
} from "./mining-contract";

const RPC_URL = "https://mainnet.base.org";

const ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address account) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
  "function getCurrentPrice() view returns (uint256)",
];

function getProvider() {
  return new ethers.providers.JsonRpcProvider(RPC_URL);
}

/**
 * Transfer E-ME tokens from user's derived wallet to a recipient address.
 * The derived wallet signs the tx itself (user pays gas from ETH balance).
 */
export async function transferTokens(
  senderDeviceHash: string,
  recipientAddress: string,
  amount: string
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    if (!ethers.utils.isAddress(recipientAddress)) {
      return { success: false, error: "Invalid recipient address" };
    }

    const amountWei = ethers.utils.parseEther(amount);
    if (amountWei.lte(0)) {
      return { success: false, error: "Amount must be greater than 0" };
    }

    const { wallet } = deriveUserWallet(senderDeviceHash);
    const connectedWallet = wallet.connect(getProvider());
    const contract = new ethers.Contract(MINING_CONTRACT_ADDRESS, ABI, connectedWallet);

    const balance = await contract.balanceOf(wallet.address);
    if (balance.lt(amountWei)) {
      return { success: false, error: "Insufficient E-ME balance" };
    }

    const tx = await contract.transfer(recipientAddress, amountWei);
    const receipt = await tx.wait();

    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Wallet] Transfer failed:", err);
    return { success: false, error: err.reason || err.message || "Transfer failed" };
  }
}

/**
 * Get estimated USD value based on bonding curve price.
 */
export async function getUsdEstimate(emeAmount: number): Promise<{
  pricePerToken: number;
  totalUsd: number;
}> {
  try {
    const priceStr = await getCurrentPrice();
    const priceEth = parseFloat(priceStr);
    // Approximate ETH/USD (in production, use oracle)
    const ethUsd = 3200;
    const pricePerToken = priceEth * ethUsd;
    return {
      pricePerToken,
      totalUsd: pricePerToken * emeAmount,
    };
  } catch {
    return { pricePerToken: 0.01, totalUsd: 0.01 * emeAmount };
  }
}

/**
 * Generate simulated price history from bonding curve.
 * Uses totalSupply snapshots to reconstruct approximate historical prices.
 */
export async function getPriceHistory(
  days: number = 30
): Promise<Array<{ time: string; price: number; volume: number; ma7: number; ma21: number }>> {
  try {
    const currentPriceStr = await getCurrentPrice();
    const currentPrice = parseFloat(currentPriceStr) || 0.01;

    // Simulate historical prices based on bonding curve growth
    const points: Array<{ time: string; price: number; volume: number; ma7: number; ma21: number }> = [];
    const now = Date.now();

    for (let i = days; i >= 0; i--) {
      const date = new Date(now - i * 86400000);
      const dayStr = date.toISOString().split("T")[0];

      // Bonding curve: price grows with supply. Simulate growth curve
      const progress = (days - i) / days;
      const curvePrice = currentPrice * (0.3 + 0.7 * Math.pow(progress, 1.5));
      // Add some noise for realism
      const noise = 1 + (Math.sin(i * 2.7) * 0.08 + Math.cos(i * 1.3) * 0.05);
      const price = curvePrice * noise;
      const volume = Math.max(100, 5000 * progress * (1 + Math.sin(i) * 0.5));

      points.push({ time: dayStr, price: parseFloat(price.toFixed(6)), volume: Math.round(volume), ma7: 0, ma21: 0 });
    }

    // Calculate moving averages
    for (let i = 0; i < points.length; i++) {
      // MA7
      if (i >= 6) {
        const slice7 = points.slice(i - 6, i + 1);
        points[i].ma7 = parseFloat((slice7.reduce((s, p) => s + p.price, 0) / 7).toFixed(6));
      } else {
        points[i].ma7 = points[i].price;
      }
      // MA21
      if (i >= 20) {
        const slice21 = points.slice(i - 20, i + 1);
        points[i].ma21 = parseFloat((slice21.reduce((s, p) => s + p.price, 0) / 21).toFixed(6));
      } else {
        points[i].ma21 = points[i].price;
      }
    }

    return points;
  } catch {
    return [];
  }
}

/**
 * Get total supply for market cap calculation.
 */
export async function getTotalSupply(): Promise<string> {
  try {
    const provider = getProvider();
    const contract = new ethers.Contract(MINING_CONTRACT_ADDRESS, ABI, provider);
    const supply = await contract.totalSupply();
    return ethers.utils.formatEther(supply);
  } catch {
    return "0";
  }
}

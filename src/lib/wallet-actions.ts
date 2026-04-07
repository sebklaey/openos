/**
 * Wallet actions: transfer tokens, get price history, swap estimation.
 */
import { ethers } from "ethers";
import {
  MINING_CONTRACT_ADDRESS,
  getOnChainBalance,
  getCurrentPrice,
  systemTransfer,
  getMiningIdentityData,
} from "./mining-contract";

/**
 * Transfer E-ME tokens from user to recipient via system wallet.
 */
export async function transferTokens(
  senderAddress: string,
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

    // Check balance
    const balanceStr = await getOnChainBalance(senderAddress);
    const balanceWei = ethers.utils.parseEther(balanceStr);
    if (balanceWei.lt(amountWei)) {
      return { success: false, error: "Insufficient E-ME balance" };
    }

    return await systemTransfer(senderAddress, recipientAddress, amountWei);
  } catch (err: any) {
    console.error("[Wallet] Transfer failed:", err);
    return { success: false, error: err.reason || err.message || "Transfer failed" };
  }
}

/**
 * Get estimated USD value based on estimated price.
 */
export async function getUsdEstimate(emeAmount: number): Promise<{
  pricePerToken: number;
  totalUsd: number;
}> {
  try {
    const priceStr = await getCurrentPrice();
    const priceEth = parseFloat(priceStr);
    const ethUsd = 2100; // approximate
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
 * Generate simulated price history from reward formula.
 */
export async function getPriceHistory(
  days: number = 30
): Promise<Array<{ time: string; price: number; volume: number; ma7: number; ma21: number }>> {
  try {
    const currentPriceStr = await getCurrentPrice();
    const currentPrice = parseFloat(currentPriceStr) || 0.01;

    const points: Array<{ time: string; price: number; volume: number; ma7: number; ma21: number }> = [];
    const now = Date.now();

    for (let i = days; i >= 0; i--) {
      const date = new Date(now - i * 86400000);
      const dayStr = date.toISOString().split("T")[0];
      const progress = (days - i) / days;
      const curvePrice = currentPrice * (0.3 + 0.7 * Math.pow(progress, 1.5));
      const noise = 1 + (Math.sin(i * 2.7) * 0.08 + Math.cos(i * 1.3) * 0.05);
      const price = curvePrice * noise;
      const volume = Math.max(100, 5000 * progress * (1 + Math.sin(i) * 0.5));
      points.push({ time: dayStr, price: parseFloat(price.toFixed(6)), volume: Math.round(volume), ma7: 0, ma21: 0 });
    }

    for (let i = 0; i < points.length; i++) {
      if (i >= 6) {
        points[i].ma7 = parseFloat((points.slice(i - 6, i + 1).reduce((s, p) => s + p.price, 0) / 7).toFixed(6));
      } else {
        points[i].ma7 = points[i].price;
      }
      if (i >= 20) {
        points[i].ma21 = parseFloat((points.slice(i - 20, i + 1).reduce((s, p) => s + p.price, 0) / 21).toFixed(6));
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
 * Get total supply — not available in this contract, return 0.
 */
export async function getTotalSupply(): Promise<string> {
  return "0";
}

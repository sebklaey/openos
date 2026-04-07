/**
 * Local Wallet Manager
 * Auto-generates and persists a client-side wallet for identity.
 */
import { ethers } from "ethers";

const WALLET_KEY = "web4-local-wallet";

interface StoredWallet {
  address: string;
  privateKey: string;
  createdAt: number;
}

export function getOrCreateLocalWallet(): { address: string; privateKey: string } {
  try {
    const stored = localStorage.getItem(WALLET_KEY);
    if (stored) {
      const data: StoredWallet = JSON.parse(stored);
      // Verify it's valid
      const wallet = new ethers.Wallet(data.privateKey);
      if (wallet.address === data.address) {
        return { address: data.address, privateKey: data.privateKey };
      }
    }
  } catch {}

  // Generate new wallet
  const wallet = ethers.Wallet.createRandom();
  const data: StoredWallet = {
    address: wallet.address,
    privateKey: wallet.privateKey,
    createdAt: Date.now(),
  };
  try {
    localStorage.setItem(WALLET_KEY, JSON.stringify(data));
  } catch {}
  return { address: data.address, privateKey: data.privateKey };
}

export function getLocalAddress(): string {
  return getOrCreateLocalWallet().address;
}

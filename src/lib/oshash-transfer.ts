/**
 * OSHASH Transfer — Send ERC-20 OSHASH on Base via the Farcaster wallet provider.
 * Used to "give value" to signed Chladni flowers by transferring to the Flower Vault.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { ethers } from "ethers";

export const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";
const BASE_CHAIN_ID = "0x2105"; // 8453

const ERC20_ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
  "function decimals() view returns (uint8)",
];

/**
 * Transfer OSHASH tokens to a recipient using the in-app wallet provider
 * (Farcaster mini app injects an EIP-1193 provider).
 */
export async function transferOshash(
  to: string,
  amount: number,
  walletProvider: any
): Promise<{ txHash: string; from: string }> {
  if (!walletProvider) throw new Error("No wallet provider available");
  if (!amount || amount <= 0) throw new Error("Amount must be > 0");

  const provider = new ethers.providers.Web3Provider(walletProvider);

  // Make sure we're on Base
  try {
    const net = await provider.getNetwork();
    if (net.chainId !== 8453) {
      try {
        await walletProvider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_CHAIN_ID }],
        });
      } catch {
        // ignore — try the tx anyway
      }
    }
  } catch {}

  const signer = provider.getSigner();
  const from = await signer.getAddress();
  const token = new ethers.Contract(OSHASH_TOKEN, ERC20_ABI, signer);

  let decimals = 18;
  try { decimals = await token.decimals(); } catch {}

  const value = ethers.utils.parseUnits(amount.toString(), decimals);
  const tx = await token.transfer(to, value);
  return { txHash: tx.hash, from };
}

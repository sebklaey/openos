/**
 * OSHASH Transfer — Send ERC-20 OSHASH on Base via the Farcaster wallet provider.
 * Uses raw EIP-1193 calls (eth_accounts + eth_sendTransaction) because the
 * Farcaster mini-app provider does NOT support eth_requestAccounts.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { ethers } from "ethers";

export const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";
const BASE_CHAIN_ID = "0x2105"; // 8453

const ERC20_IFACE = new ethers.utils.Interface([
  "function transfer(address to, uint256 amount) returns (bool)",
  "function decimals() view returns (uint8)",
]);

async function getAccount(provider: any): Promise<string> {
  // Try eth_accounts first (Farcaster mini app)
  try {
    const accs: string[] = await provider.request({ method: "eth_accounts" });
    if (accs && accs[0]) return accs[0];
  } catch {}
  // Fall back to eth_requestAccounts (standard wallets)
  try {
    const accs: string[] = await provider.request({ method: "eth_requestAccounts" });
    if (accs && accs[0]) return accs[0];
  } catch {}
  throw new Error("No wallet account available");
}

async function ensureBase(provider: any) {
  try {
    const chainId: string = await provider.request({ method: "eth_chainId" });
    if (chainId?.toLowerCase() !== BASE_CHAIN_ID) {
      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_CHAIN_ID }],
        });
      } catch {
        // ignore, try the tx anyway
      }
    }
  } catch {}
}

/**
 * Transfer OSHASH tokens to a recipient using the in-app wallet provider.
 */
export async function transferOshash(
  to: string,
  amount: number,
  walletProvider: any
): Promise<{ txHash: string; from: string }> {
  if (!walletProvider) throw new Error("No wallet provider available");
  if (!amount || amount <= 0) throw new Error("Amount must be > 0");

  await ensureBase(walletProvider);
  const from = await getAccount(walletProvider);

  // OSHASH is a standard ERC-20 with 18 decimals — skip the read call
  // (Farcaster provider may not support arbitrary eth_call either).
  const decimals = 18;
  const value = ethers.utils.parseUnits(amount.toString(), decimals);
  const data = ERC20_IFACE.encodeFunctionData("transfer", [to, value]);

  const txHash: string = await walletProvider.request({
    method: "eth_sendTransaction",
    params: [
      {
        from,
        to: OSHASH_TOKEN,
        data,
        value: "0x0",
      },
    ],
  });

  return { txHash, from };
}

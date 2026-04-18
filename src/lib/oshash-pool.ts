/**
 * OSHASH Pool — claim Flower-Score points for OSHASH tokens.
 * Pool: 0xfC62C49Ab23B41aFADA8a0048313EC8687447783 (Base)
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { BrowserProvider, Contract, type Eip1193Provider } from "ethers";
import { supabase } from "@/integrations/supabase/client";
import { OSHASH_POOL_ADDRESS, getFlowerScore, markPointsClaimed } from "@/lib/flower-values";

const BASE_CHAIN_ID_HEX = "0x2105"; // 8453

const POOL_ABI = [
  "function claim(uint256 totalPoints, bytes32 nonce, uint256 deadline, bytes signature) external",
  "function claimedPoints(address) view returns (uint256)",
  "function rewardPerPoint() view returns (uint256)",
  "function poolBalance() view returns (uint256)",
];

async function ensureBase(provider: any) {
  try {
    const cur = await provider.request({ method: "eth_chainId" });
    if (cur === BASE_CHAIN_ID_HEX) return;
    await provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: BASE_CHAIN_ID_HEX }],
    });
  } catch {}
}

/** Claim all currently-earned Flower Score points for OSHASH. */
export async function claimFlowerScore(walletProvider: Eip1193Provider) {
  const total = getFlowerScore();
  if (!total || total <= 0) throw new Error("No points to claim");
  if (!walletProvider) throw new Error("Connect your wallet first");

  await ensureBase(walletProvider);
  const browser = new BrowserProvider(walletProvider as any);
  const signer = await browser.getSigner();
  const user = await signer.getAddress();

  // Get signed attestation from edge function
  const { data, error } = await supabase.functions.invoke("sign-flower-claim", {
    body: { user, totalPoints: total },
  });
  if (error) throw new Error(error.message || "sign request failed");
  if (!data?.signature) throw new Error(data?.error || "no signature returned");

  const pool = new Contract(OSHASH_POOL_ADDRESS, POOL_ABI, signer);
  const tx = await pool.claim(data.totalPoints, data.nonce, data.deadline, data.signature);
  const receipt = await tx.wait();

  // Mark all currently-earned points as claimed (matches contract's claimedPoints[user] = totalPoints)
  markPointsClaimed(total - (await getOnchainClaimedSafe(user, browser)));

  return { txHash: receipt?.hash || tx.hash, totalPoints: total };
}

async function getOnchainClaimedSafe(user: string, browser: BrowserProvider): Promise<number> {
  try {
    const ro = new Contract(OSHASH_POOL_ADDRESS, POOL_ABI, browser);
    const v: bigint = await ro.claimedPoints(user);
    return Number(v);
  } catch { return 0; }
}

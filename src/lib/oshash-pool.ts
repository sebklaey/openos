/**
 * OSHASH Pool — claim Flower-Score points for OSHASH tokens.
 * Pool: 0xF1EFA2a74a3f45eD29A2DD85e4775872380BCA5C (Base)
 *
 * Uses raw EIP-1193 calls (compatible with Farcaster mini-app provider).
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { ethers } from "ethers";
import { supabase } from "@/integrations/supabase/client";
import { OSHASH_POOL_ADDRESS, getFlowerScore, markPointsClaimed, resetRecognitionMemory } from "@/lib/flower-values";
import { resetStakeBudget } from "@/lib/chain-stake";

const BASE_CHAIN_ID = "0x2105"; // 8453

const POOL_IFACE = new ethers.utils.Interface([
  "function claim(uint256 totalPoints, bytes32 nonce, uint256 deadline, bytes signature)",
]);

async function getAccount(provider: any): Promise<string> {
  try {
    const accs: string[] = await provider.request({ method: "eth_accounts" });
    if (accs && accs[0]) return accs[0];
  } catch {}
  try {
    const accs: string[] = await provider.request({ method: "eth_requestAccounts" });
    if (accs && accs[0]) return accs[0];
  } catch {}
  throw new Error("No wallet account available");
}

async function ensureBase(provider: any) {
  try {
    const cur: string = await provider.request({ method: "eth_chainId" });
    if (cur?.toLowerCase() !== BASE_CHAIN_ID) {
      try {
        await provider.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId: BASE_CHAIN_ID }],
        });
      } catch {}
    }
  } catch {}
}

/** Claim all currently-earned Flower Score points for OSHASH. */
export async function claimFlowerScore(walletProvider: any): Promise<{ txHash: string; points: number }> {
  const total = getFlowerScore();
  if (!total || total <= 0) throw new Error("No points to claim");
  if (!walletProvider) throw new Error("Connect your wallet first");

  await ensureBase(walletProvider);
  const from = await getAccount(walletProvider);

  // Get signed attestation from edge function
  const { data, error } = await supabase.functions.invoke("sign-flower-claim", {
    body: { user: from, totalPoints: total },
  });
  if (error) throw new Error(error.message || "Sign request failed");
  if (!data?.signature) throw new Error(data?.error || "No signature returned");

  const callData = POOL_IFACE.encodeFunctionData("claim", [
    data.totalPoints,
    data.nonce,
    data.deadline,
    data.signature,
  ]);

  const txHash: string = await walletProvider.request({
    method: "eth_sendTransaction",
    params: [{ from, to: OSHASH_POOL_ADDRESS, data: callData, value: "0x0" }],
  });

  // Mark all currently-earned points as claimed (mirrors contract: claimedPoints[user] = totalPoints)
  markPointsClaimed(total);
  // Start a fresh cycle: same flowers can score again, full stake budget refills.
  resetRecognitionMemory();
  resetStakeBudget();

  return { txHash, points: total };
}

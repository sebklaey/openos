/**
 * OSHASH Claim — redeem Flower-Score points for OSHASH tokens.
 *
 * The system wallet (treasury) sends OSHASH directly to the user's wallet.
 * No on-chain contract call is needed from the user — gasless from the
 * user's perspective. The edge function returns a Base tx hash.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { supabase } from "@/integrations/supabase/client";
import {
  OSHASH_POOL_ADDRESS,
  getFlowerScore,
  markPointsClaimed,
  resetRecognitionMemory,
} from "@/lib/flower-values";
import { resetStakeBudget } from "@/lib/chain-stake";

export { OSHASH_POOL_ADDRESS };

async function getAccount(provider: any): Promise<string> {
  if (!provider) throw new Error("Connect your wallet first");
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

/** Claim all currently-earned Flower Score points for OSHASH (gasless). */
export async function claimFlowerScore(
  walletProvider: any
): Promise<{ txHash: string; points: number }> {
  const total = getFlowerScore();
  if (!total || total <= 0) throw new Error("No points to claim");

  const recipient = await getAccount(walletProvider);

  const { data, error } = await supabase.functions.invoke("sign-flower-claim", {
    body: { user: recipient, totalPoints: total },
  });
  const payload = data as {
    success?: boolean;
    txHash?: string;
    points?: number;
    error?: string;
    have?: string;
    need?: string;
    treasury?: string;
  } | null;

  if (error && !payload) {
    throw new Error(error.message || "Claim request failed");
  }
  if (!payload?.success || !payload?.txHash) {
    if (payload?.error === "treasury underfunded") {
      const have = payload.have ? Number(payload.have) / 1e18 : 0;
      const need = payload.need ? Number(payload.need) / 1e18 : 0;
      throw new Error(`Treasury underfunded: ${have.toLocaleString(undefined, { maximumFractionDigits: 4 })} / ${need.toLocaleString(undefined, { maximumFractionDigits: 4 })} OSHASH available`);
    }
    throw new Error(payload?.error || error?.message || "Claim failed");
  }

  // Mirror server-side bookkeeping locally.
  markPointsClaimed(Number(payload.points) || total);
  resetRecognitionMemory();
  resetStakeBudget();

  return { txHash: payload.txHash as string, points: Number(payload.points) || total };
}

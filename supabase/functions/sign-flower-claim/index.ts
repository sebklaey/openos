/**
 * sign-flower-claim — pays out OSHASH directly from the system wallet.
 *
 * Background:
 *   The deployed OSHASHPool contract has a bug in _recover (calls
 *   ecrecover(hash, v, s, r) instead of v, r, s). Trying to compensate
 *   client-side by swapping r/s breaks low-s enforcement, so claims fail.
 *
 * Workaround:
 *   The system wallet holds the OSHASH supply and sends tokens directly
 *   to the claiming user. The frontend submits the user address +
 *   total points; the function computes the unclaimed delta, broadcasts
 *   an ERC-20 transfer on Base, and returns the tx hash.
 *
 * Body:    { user: 0x..., totalPoints: number }
 * Returns: { txHash, amount, points, user }
 */
// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { ethers } from "https://esm.sh/ethers@6.13.2";

const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";
const BASE_RPC = "https://mainnet.base.org";
// 1 point = 1 OSHASH (whole-token, since OSHASH has 18 decimals)
const REWARD_PER_POINT_WEI = 10n ** 18n;

const ERC20_ABI = [
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { user, totalPoints } = await req.json();
    if (!user || !/^0x[0-9a-fA-F]{40}$/.test(user)) {
      return json({ success: false, error: "invalid user address" });
    }
    const pts = Math.max(0, Math.floor(Number(totalPoints) || 0));
    if (pts <= 0) return json({ success: false, error: "no points to claim" });

    const pk = Deno.env.get("SYSTEM_WALLET_PRIVATE_KEY");
    if (!pk) throw new Error("missing SYSTEM_WALLET_PRIVATE_KEY");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const db = createClient(supabaseUrl, serviceKey);

    // Track claimed points per user in web4_state_log to prevent double-claims
    const userKey = user.toLowerCase();
    const { data: priorClaims } = await db
      .from("web4_state_log")
      .select("payload")
      .eq("mutation_type", "flower-claim-paid")
      .eq("identity_hash", userKey);

    const alreadyClaimed = (priorClaims || []).reduce(
      (maxClaimed: number, row: any) => {
        const claimedTotal = Number(row?.payload?.totalPoints);
        const claimedDelta = Number(row?.payload?.points);
        return Math.max(
          maxClaimed,
          Number.isFinite(claimedTotal) ? claimedTotal : 0,
          Number.isFinite(claimedDelta) ? claimedDelta : 0,
        );
      },
      0
    );
    const newPoints = pts - alreadyClaimed;
    if (newPoints <= 0) return json({ success: false, error: "nothing new to claim" });

    const amountWei = BigInt(newPoints) * REWARD_PER_POINT_WEI;

    // Send the ERC-20 transfer from the system wallet.
    const provider = new ethers.JsonRpcProvider(BASE_RPC, 8453);
    const wallet = new ethers.Wallet(pk.startsWith("0x") ? pk : "0x" + pk, provider);
    const token = new ethers.Contract(OSHASH_TOKEN, ERC20_ABI, wallet);

    const bal: bigint = await token.balanceOf(wallet.address);
    if (bal < amountWei) {
      return json({
        success: false,
        error: "treasury underfunded",
        treasury: wallet.address,
        have: bal.toString(),
        need: amountWei.toString(),
      });
    }

    const tx = await token.transfer(user, amountWei);
    const receipt = await tx.wait(1);

    await db.from("web4_state_log").insert({
      mutation_type: "flower-claim-paid",
      identity_hash: userKey,
      payload: { points: newPoints, totalPoints: pts, amountWei: amountWei.toString(), txHash: tx.hash },
      signature: tx.hash,
      sig_hash: tx.hash.slice(0, 18),
    });

    return json({
      success: true,
      txHash: tx.hash,
      blockNumber: receipt?.blockNumber ?? null,
      points: newPoints,
      totalPoints: pts,
      amountWei: amountWei.toString(),
      treasury: wallet.address,
    });
  } catch (e: any) {
    console.error("[sign-flower-claim]", e);
    return json({ success: false, error: e?.message || "claim failed" });
  }
});

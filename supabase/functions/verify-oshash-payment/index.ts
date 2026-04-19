/**
 * verify-oshash-payment — Verify that a tx hash is an OSHASH ERC-20 transfer
 * to the OpenOS treasury for at least the required USD amount, priced live.
 *
 * Public function — no auth required (pay-by-wallet, no Supabase user needed).
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const TREASURY = "0x26F8A80f3292ea2E693cBBE20610c8fe33cB4481".toLowerCase();
const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07".toLowerCase();
const BASE_RPC = "https://mainnet.base.org";
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";
const OSHASH_DECIMALS = 18;

const TIER_USD: Record<string, number> = {
  starter: 99,
  business: 799,
  enterprise_growth: 3999,
  enterprise_scale: 15999,
  enterprise_unlimited: 79999,
};

async function getOshashPriceUsd(): Promise<number> {
  const r = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${OSHASH_TOKEN}`);
  if (!r.ok) throw new Error(`DexScreener ${r.status}`);
  const j = await r.json();
  const pairs: any[] = j?.pairs || [];
  const best = pairs
    .filter((p) => p.chainId === "base" && p.priceUsd)
    .sort((a, b) => (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0))[0];
  const price = parseFloat(best?.priceUsd || "0");
  if (!price || !isFinite(price)) throw new Error("OSHASH price unavailable");
  return price;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { txHash, tierId } = await req.json();

    if (!txHash || !tierId) {
      return new Response(JSON.stringify({ success: false, error: "Missing parameters" }), {
        status: 400, headers: corsHeaders,
      });
    }
    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
      return new Response(JSON.stringify({ success: false, error: "Invalid txHash" }), {
        status: 400, headers: corsHeaders,
      });
    }
    const expectedUsd = TIER_USD[tierId];
    if (!expectedUsd) {
      return new Response(JSON.stringify({ success: false, error: "Invalid tier" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Get receipt
    const receiptRes = await fetch(BASE_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1,
        method: "eth_getTransactionReceipt",
        params: [txHash],
      }),
    });
    const receipt = (await receiptRes.json())?.result;
    if (!receipt) {
      return new Response(JSON.stringify({ success: false, error: "Transaction not found yet — try again in a few seconds" }), {
        status: 404, headers: corsHeaders,
      });
    }
    if (receipt.status !== "0x1") {
      return new Response(JSON.stringify({ success: false, error: "Transaction failed on-chain" }), {
        status: 400, headers: corsHeaders,
      });
    }
    if (receipt.to?.toLowerCase() !== OSHASH_TOKEN) {
      return new Response(JSON.stringify({ success: false, error: "Transaction is not an OSHASH transfer" }), {
        status: 400, headers: corsHeaders,
      });
    }

    const transferLog = receipt.logs?.find((log: any) => {
      if (log.address?.toLowerCase() !== OSHASH_TOKEN) return false;
      if (log.topics?.[0] !== TRANSFER_TOPIC) return false;
      const toAddr = "0x" + log.topics[2]?.slice(26);
      return toAddr.toLowerCase() === TREASURY;
    });
    if (!transferLog) {
      return new Response(JSON.stringify({ success: false, error: "No OSHASH transfer to treasury found in this transaction" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Decode amount
    const rawAmount = BigInt(transferLog.data);
    const divisor = BigInt(10) ** BigInt(OSHASH_DECIMALS);
    // Use a precise float by splitting into whole+fraction
    const whole = rawAmount / divisor;
    const frac = rawAmount % divisor;
    const oshashAmount = Number(whole) + Number(frac) / Number(divisor);

    // Live price + tolerance (allow 5% slippage / price drift)
    const priceUsd = await getOshashPriceUsd();
    const paidUsd = oshashAmount * priceUsd;
    const minUsd = expectedUsd * 0.95;

    if (paidUsd < minUsd) {
      return new Response(JSON.stringify({
        success: false,
        error: `Insufficient payment: ${oshashAmount.toFixed(4)} OSHASH ≈ $${paidUsd.toFixed(2)}, need ≥ $${expectedUsd}`,
        oshashAmount, priceUsd, paidUsd, expectedUsd,
      }), { status: 400, headers: corsHeaders });
    }

    const fromAddr = "0x" + transferLog.topics[1]?.slice(26);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();

    console.log(`[OSHASH] Verified: ${oshashAmount} OSHASH ≈ $${paidUsd.toFixed(2)} from ${fromAddr}, tier=${tierId}`);

    return new Response(JSON.stringify({
      success: true,
      tier: tierId,
      oshashAmount,
      priceUsd,
      paidUsd,
      expectedUsd,
      fromAddress: fromAddr,
      txHash,
      expiresAt,
    }), { headers: corsHeaders });
  } catch (error: any) {
    console.error("[OSHASH] Error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: corsHeaders,
    });
  }
});

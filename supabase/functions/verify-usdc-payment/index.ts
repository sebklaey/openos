import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const TREASURY = "0x26F8A80f3292ea2E693cBBE20610c8fe33cB4481".toLowerCase();
const USDC_CONTRACT = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913".toLowerCase();
const BASE_RPC = "https://mainnet.base.org";
// ERC-20 Transfer event topic
const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const TIER_PRICES: Record<string, number> = {
  starter: 99,
  business: 799,
  enterprise_growth: 3999,
  enterprise_scale: 15999,
  enterprise_unlimited: 79999,
};

const TIER_LIMITS: Record<string, number> = {
  starter: 10_000,
  business: 100_000,
  enterprise_growth: 1_000_000,
  enterprise_scale: 10_000_000,
  enterprise_unlimited: 999_999_999,
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { txHash, userId, tierId } = await req.json();

    if (!txHash || !userId || !tierId) {
      return new Response(JSON.stringify({ success: false, error: "Missing parameters" }), {
        status: 400, headers: corsHeaders,
      });
    }

    if (!/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
      return new Response(JSON.stringify({ success: false, error: "Invalid txHash" }), {
        status: 400, headers: corsHeaders,
      });
    }

    const expectedPrice = TIER_PRICES[tierId];
    if (!expectedPrice) {
      return new Response(JSON.stringify({ success: false, error: "Invalid tier" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Fetch transaction receipt from Base
    const receiptRes = await fetch(BASE_RPC, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: 1,
        method: "eth_getTransactionReceipt",
        params: [txHash],
      }),
    });
    const receiptData = await receiptRes.json();
    const receipt = receiptData.result;

    if (!receipt) {
      return new Response(JSON.stringify({ success: false, error: "Transaction not found — try again in a few seconds" }), {
        status: 404, headers: corsHeaders,
      });
    }

    // Check success
    if (receipt.status !== "0x1") {
      return new Response(JSON.stringify({ success: false, error: "Transaction failed on-chain" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Check it's to USDC contract
    if (receipt.to?.toLowerCase() !== USDC_CONTRACT) {
      return new Response(JSON.stringify({ success: false, error: "Transaction is not a USDC transfer" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Find the Transfer event log to treasury
    const transferLog = receipt.logs?.find((log: any) => {
      if (log.address?.toLowerCase() !== USDC_CONTRACT) return false;
      if (log.topics?.[0] !== TRANSFER_TOPIC) return false;
      // topics[2] = to address (padded)
      const toAddr = "0x" + log.topics[2]?.slice(26);
      return toAddr.toLowerCase() === TREASURY;
    });

    if (!transferLog) {
      return new Response(JSON.stringify({ success: false, error: "No USDC transfer to treasury found in this transaction" }), {
        status: 400, headers: corsHeaders,
      });
    }

    // Decode amount (USDC has 6 decimals)
    const rawAmount = BigInt(transferLog.data);
    const usdcAmount = Number(rawAmount) / 1_000_000;

    if (usdcAmount < expectedPrice) {
      return new Response(JSON.stringify({ 
        success: false, 
        error: `Insufficient payment: ${usdcAmount} USDC sent, ${expectedPrice} USDC required` 
      }), {
        status: 400, headers: corsHeaders,
      });
    }

    // All checks passed — credit the user
    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const fromAddr = "0x" + transferLog.topics[1]?.slice(26);

    // Upsert subscription
    await supabase.from("subscriptions").upsert({
      user_id: userId,
      paddle_subscription_id: txHash, // reuse column for tx hash
      paddle_customer_id: fromAddr,    // reuse column for wallet
      product_id: tierId,
      price_id: `usdc_${tierId}`,
      status: "active",
      environment: "live",
      current_period_start: now.toISOString(),
      current_period_end: periodEnd.toISOString(),
      updated_at: now.toISOString(),
    }, { onConflict: "paddle_subscription_id" });

    console.log(`[USDC] Payment verified: ${usdcAmount} USDC from ${fromAddr}, tier=${tierId}, user=${userId}`);

    return new Response(JSON.stringify({ 
      success: true, 
      amount: usdcAmount,
      tier: tierId,
      expiresAt: periodEnd.toISOString(),
    }), { headers: corsHeaders });

  } catch (error) {
    console.error("[USDC] Error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: corsHeaders,
    });
  }
});

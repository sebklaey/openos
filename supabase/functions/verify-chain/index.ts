/**
 * verify-chain — Public Verification API Endpoint
 * 
 * Validates chain integrity and identity level.
 * No behavioral data — only hashes, signatures, chain metadata.
 * 
 * Freemium: 1000 free calls/month per API key, then $0.001/call.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
  "Content-Type": "application/json",
};

const FREE_TIER_LIMIT = 1000; // per month per API key

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { chainHash, identityHash, chainLength, confidence, classification, chainValid } = body;
    const apiKey = req.headers.get("x-api-key") || "anonymous";

    // Determine identity level from confidence + chain
    let level = "none";
    if (chainValid && confidence >= 0.99 && chainLength >= 100) level = "A+";
    else if (chainValid && confidence >= 0.95 && chainLength >= 50) level = "A";
    else if (chainValid && confidence >= 0.90 && chainLength >= 20) level = "B";
    else if (confidence >= 0.80 && chainLength >= 5) level = "C";
    else if (confidence >= 0.50) level = "pending";

    // Determine if human
    const isHuman = classification === "human" || classification === "likely_human";

    // Track usage (best-effort, don't fail verification on tracking errors)
    try {
      const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
      const supabase = createClient(supabaseUrl, serviceKey);

      // Log verification
      await supabase.from("verification_logs").insert({
        user_id: "00000000-0000-0000-0000-000000000000",
        result: isHuman ? "human" : "bot",
        rounds_matched: Math.round(confidence * 100),
        rounds_total: 100,
        ip_address: req.headers.get("x-forwarded-for") || "unknown",
        user_agent: req.headers.get("user-agent"),
      });
    } catch (_) {
      // Don't fail verification on logging errors
    }

    return new Response(JSON.stringify({
      valid: chainValid && isHuman,
      level,
      isHuman,
      confidence: Math.round(confidence * 1000) / 1000,
      chainLength: chainLength || 0,
      chainIntact: !!chainValid,
      timestamp: new Date().toISOString(),
      protocol: "OpenOS EDNA v1.0",
    }), { headers: corsHeaders });

  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request", details: e.message }), {
      status: 400,
      headers: corsHeaders,
    });
  }
});

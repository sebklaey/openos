import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const BodySchema = z.object({
  samples: z.array(z.array(z.number())).min(20).max(24),
  threshold: z.number().min(0.5).max(1).optional().default(0.85),
});

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    mA += a[i] * a[i];
    mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
  }

  // Validate API key
  const apiKey = req.headers.get("x-api-key");
  if (!apiKey) {
    return new Response(JSON.stringify({ error: "Missing x-api-key header" }), { status: 401, headers: corsHeaders });
  }

  // Hash the key to look it up
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(apiKey));
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const keyHash = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

  const { data: keyRow, error: keyError } = await supabase
    .from("api_keys")
    .select("id, user_id, is_active")
    .eq("key_hash", keyHash)
    .single();

  if (keyError || !keyRow) {
    return new Response(JSON.stringify({ error: "Invalid API key" }), { status: 401, headers: corsHeaders });
  }

  if (!keyRow.is_active) {
    return new Response(JSON.stringify({ error: "API key is disabled" }), { status: 403, headers: corsHeaders });
  }

  // Check credits
  const { data: creditRow } = await supabase
    .from("credit_balances")
    .select("balance")
    .eq("user_id", keyRow.user_id)
    .single();

  if (!creditRow || creditRow.balance <= 0) {
    return new Response(JSON.stringify({ error: "Insufficient credits" }), { status: 402, headers: corsHeaders });
  }

  // Validate body
  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request body", details: (e as z.ZodError).flatten?.() }), {
      status: 400, headers: corsHeaders,
    });
  }

  const { samples, threshold } = body;

  // Run verification: compare each sample against all previous ones
  let matchCount = 0;
  const baseline = samples[0];

  for (let i = 0; i < samples.length; i++) {
    if (i === 0) {
      matchCount++;
      continue;
    }
    // Compare against all previous samples
    let maxSim = 0;
    for (let j = 0; j < i; j++) {
      const sim = cosineSimilarity(samples[i], samples[j]);
      if (sim > maxSim) maxSim = sim;
    }
    if (maxSim >= threshold) matchCount++;
  }

  const verified = matchCount >= 20;
  const result = verified ? "verified" : "failed";

  // Deduct credit
  const deducted = await supabase.rpc("deduct_credit", { p_user_id: keyRow.user_id });

  // Log the credit transaction
  await supabase.from("credit_transactions").insert({
    user_id: keyRow.user_id,
    type: "usage",
    amount: -1,
    description: `Verification: ${result}`,
  });

  // Log the verification
  await supabase.from("verification_logs").insert({
    api_key_id: keyRow.id,
    user_id: keyRow.user_id,
    result,
    rounds_matched: matchCount,
    rounds_total: samples.length,
    ip_address: req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || null,
    user_agent: req.headers.get("user-agent") || null,
  });

  // Update last_used_at
  await supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);

  return new Response(
    JSON.stringify({
      verified,
      matchCount,
      totalRounds: samples.length,
      requiredMatches: 20,
      threshold,
    }),
    { status: 200, headers: corsHeaders }
  );
});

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
  api_key: z.string().min(1),
  match_count: z.number().min(0).max(24),
  total_rounds: z.number().min(20).max(24),
});

// Simple HMAC-based token signing
async function signToken(payload: Record<string, unknown>, secret: string): Promise<string> {
  const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" })).replace(/=/g, "");
  const body = btoa(JSON.stringify(payload)).replace(/=/g, "");
  const data = `${header}.${body}`;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const sigB64 = btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");

  return `${data}.${sigB64}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
  }

  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400, headers: corsHeaders });
  }

  const { api_key, match_count, total_rounds } = body;

  // Hash the API key to look it up
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(api_key));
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
    return new Response(JSON.stringify({ error: "API key disabled" }), { status: 403, headers: corsHeaders });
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

  const verified = match_count >= 20;

  // Deduct credit
  await supabase.rpc("deduct_credit", { p_user_id: keyRow.user_id });

  await supabase.from("credit_transactions").insert({
    user_id: keyRow.user_id,
    type: "usage",
    amount: -1,
    description: `Login verification: ${verified ? "verified" : "failed"}`,
  });

  await supabase.from("verification_logs").insert({
    api_key_id: keyRow.id,
    user_id: keyRow.user_id,
    result: verified ? "verified" : "failed",
    rounds_matched: match_count,
    rounds_total: total_rounds,
    ip_address: req.headers.get("x-forwarded-for") || null,
    user_agent: req.headers.get("user-agent") || null,
  });

  // Update last_used_at
  await supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);

  if (!verified) {
    return new Response(JSON.stringify({ error: "Verification failed", verified: false }), { status: 403, headers: corsHeaders });
  }

  // Issue a signed token
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: "openos",
    sub: "human",
    verified: true,
    match_count,
    total_rounds,
    iat: now,
    exp: now + 300, // 5 min validity
  };

  const secret = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token = await signToken(payload, secret);

  return new Response(JSON.stringify({ token, verified: true, expires_in: 300 }), {
    status: 200,
    headers: corsHeaders,
  });
});

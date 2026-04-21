/**
 * edna-ingest — Receives heartbeat from embedded snippet on participating platforms.
 * HTTP POST. Validates platform + key, drops sessions below liveness threshold, logs event.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const LIVENESS_THRESHOLD = 0.15;

const BodySchema = z.object({
  platform: z.string().min(1).max(253),
  key: z.string().min(8).max(128),
  session: z.string().min(8).max(128),
  edna_hash: z.string().regex(/^[a-f0-9]{64}$/),
  liveness: z.number().min(0).max(1),
  ts: z.number().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers: corsHeaders });
  }

  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch {
    return new Response(JSON.stringify({ error: "invalid body" }), { status: 400, headers: corsHeaders });
  }

  if (body.liveness < LIVENESS_THRESHOLD) {
    return new Response(JSON.stringify({ ok: true, dropped: "liveness" }), { headers: corsHeaders });
  }

  // Verify platform is registered + DNS-verified
  const { data: platform } = await supabase
    .from("platforms")
    .select("id, verified, domain")
    .eq("public_key", body.key)
    .eq("domain", body.platform)
    .maybeSingle();

  if (!platform) {
    return new Response(JSON.stringify({ error: "unknown platform/key" }), { status: 401, headers: corsHeaders });
  }
  if (!platform.verified) {
    return new Response(JSON.stringify({ error: "platform not DNS-verified" }), { status: 403, headers: corsHeaders });
  }

  await supabase.from("edna_events").insert({
    platform: body.platform,
    session_id: body.session,
    edna_hash: body.edna_hash,
    liveness: body.liveness,
  });

  return new Response(JSON.stringify({ ok: true }), { headers: corsHeaders });
});

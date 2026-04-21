/**
 * edna-counts — Aggregated live human counts per platform.
 * HTTP GET. Returns rolling 30-second active session counts.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const WINDOW_SECONDS = 30;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const since = new Date(Date.now() - WINDOW_SECONDS * 1000).toISOString();

  // Active heartbeats in the last 30s
  const { data: events } = await supabase
    .from("edna_events")
    .select("platform, session_id, liveness")
    .gte("created_at", since)
    .limit(50000);

  // Distinct sessions per platform
  const seen = new Map<string, Set<string>>();
  let totalLiveness = 0;
  let livenessCount = 0;
  for (const e of events || []) {
    if (!seen.has(e.platform)) seen.set(e.platform, new Set());
    seen.get(e.platform)!.add(e.session_id);
    totalLiveness += Number(e.liveness);
    livenessCount++;
  }

  const byPlatform: Record<string, number> = {};
  let total = 0;
  for (const [platform, sessions] of seen) {
    byPlatform[platform] = sessions.size;
    total += sessions.size;
  }

  // Display metadata from registry
  const { data: platforms } = await supabase
    .from("platforms")
    .select("domain, display_name")
    .eq("verified", true);

  const meta: Record<string, { name: string }> = {};
  for (const p of platforms || []) meta[p.domain] = { name: p.display_name };

  return new Response(JSON.stringify({
    total,
    by_platform: byPlatform,
    meta,
    avg_liveness: livenessCount ? Math.round((totalLiveness / livenessCount) * 1000) / 1000 : 0,
    window_seconds: WINDOW_SECONDS,
    ts: Date.now(),
  }), { headers: corsHeaders });
});

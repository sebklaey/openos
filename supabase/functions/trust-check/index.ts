/**
 * trust-check — Compute Trust Score (0–100) for a social handle.
 *
 * Signals:
 *  - hbid_linked  (40 pts): handle is linked to a verified Heart-Bloom ID
 *  - badge_posted (25 pts): proof_url present
 *  - timing       (20 pts): link verified > 7 days ago (account age proxy)
 *  - network      (15 pts): same HBID linked to multiple platforms
 *
 * Cached in trust_checks for 24h.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_PLATFORMS = ["x", "farcaster", "instagram", "linkedin"];
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const platform = (url.searchParams.get("platform") || "").toLowerCase().trim();
    const handle = (url.searchParams.get("handle") || "").toLowerCase().trim().replace(/^@/, "");

    if (!VALID_PLATFORMS.includes(platform)) {
      return json({ error: "Invalid platform. Must be x | farcaster | instagram | linkedin" }, 400);
    }
    if (!handle || handle.length > 64 || !/^[a-z0-9_.\-]+$/.test(handle)) {
      return json({ error: "Invalid handle" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // 1) Cache hit (24h)
    const { data: cached } = await supabase
      .from("trust_checks")
      .select("score, signals, checked_at")
      .eq("platform", platform)
      .eq("handle", handle)
      .order("checked_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (cached && Date.now() - new Date(cached.checked_at).getTime() < CACHE_TTL_MS) {
      return json({ platform, handle, score: cached.score, signals: cached.signals, cached: true });
    }

    // 2) Lookup link
    const { data: link } = await supabase
      .from("handle_links")
      .select("heart_bloom_id, proof_url, verified_at")
      .eq("platform", platform)
      .eq("handle", handle)
      .maybeSingle();

    const signals: Record<string, boolean | number> = {
      hbid_linked: false,
      badge_posted: false,
      timing: false,
      network: 0,
    };
    let score = 0;

    if (link?.verified_at) {
      signals.hbid_linked = true;
      score += 40;

      if (link.proof_url) { signals.badge_posted = true; score += 25; }

      const ageDays = (Date.now() - new Date(link.verified_at).getTime()) / 86_400_000;
      if (ageDays >= 7) { signals.timing = true; score += 20; }

      // Network: count other verified platforms for same HBID
      const { count } = await supabase
        .from("handle_links")
        .select("*", { count: "exact", head: true })
        .eq("heart_bloom_id", link.heart_bloom_id)
        .not("verified_at", "is", null);
      const others = Math.max(0, (count || 1) - 1);
      signals.network = others;
      score += Math.min(15, others * 5);
    }

    score = Math.max(0, Math.min(100, score));

    await supabase.from("trust_checks").upsert(
      { platform, handle, score, signals, checked_at: new Date().toISOString() },
      { onConflict: "platform,handle" }
    );

    return json({ platform, handle, score, signals, cached: false });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

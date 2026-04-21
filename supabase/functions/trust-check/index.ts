/**
 * trust-check — Existence-based Proof of Humanity (no identity).
 *
 * Returns a rolling 24h count of verified human session-proofs attached to an account.
 * Answers: "Have humans been present at this account recently?" — NOT "is this person human?".
 *
 * Query: ?account=x:sebklaey  (or farcaster:foo, instagram:bar, linkedin:baz)
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const VALID_PLATFORMS = ["x", "farcaster", "instagram", "linkedin", "anon"];
const WINDOW_MS = 24 * 60 * 60 * 1000;
const MIN_LIVENESS = 0.6;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const raw = (url.searchParams.get("account") || "").toLowerCase().trim();
    const [platform, ...rest] = raw.split(":");
    const handle = rest.join(":").replace(/^@/, "");

    if (!VALID_PLATFORMS.includes(platform)) {
      return json({ error: "Invalid account. Format: platform:handle (x|farcaster|instagram|linkedin|anon)" }, 400);
    }
    if (platform !== "anon" && (!handle || handle.length > 64 || !/^[a-z0-9_.\-]+$/.test(handle))) {
      return json({ error: "Invalid handle" }, 400);
    }

    const accountRef = platform === "anon" ? "anon" : `${platform}:${handle}`;
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const since = new Date(Date.now() - WINDOW_MS).toISOString();

    // Pull proofs in window (only liveness >= threshold count as "human")
    const { data: proofs, error } = await supabase
      .from("session_proofs")
      .select("session_nonce, block_index, liveness, created_at")
      .eq("account_ref", accountRef)
      .gte("created_at", since)
      .gte("liveness", MIN_LIVENESS)
      .order("created_at", { ascending: false })
      .limit(5000);

    if (error) return json({ error: error.message }, 500);

    // Group by session_nonce → distinct sessions
    const sessions = new Map<string, { blocks: number; lastAt: number; avgLiveness: number; sumL: number }>();
    for (const p of proofs || []) {
      const s = sessions.get(p.session_nonce) || { blocks: 0, lastAt: 0, avgLiveness: 0, sumL: 0 };
      s.blocks += 1;
      s.sumL += Number(p.liveness);
      s.avgLiveness = s.sumL / s.blocks;
      const t = new Date(p.created_at).getTime();
      if (t > s.lastAt) s.lastAt = t;
      sessions.set(p.session_nonce, s);
    }

    // A session "counts" only if it has >= 2 chained blocks (proves continuity, not a single ping)
    const validSessions = Array.from(sessions.values()).filter(s => s.blocks >= 2);
    const sessionCount = validSessions.length;
    const totalBlocks = validSessions.reduce((a, s) => a + s.blocks, 0);
    const avgLiveness = validSessions.length
      ? validSessions.reduce((a, s) => a + s.avgLiveness, 0) / validSessions.length
      : 0;
    const lastSeenAt = validSessions.reduce((m, s) => Math.max(m, s.lastAt), 0);
    const liveNow = lastSeenAt > 0 && (Date.now() - lastSeenAt) < 60_000;

    return json({
      account: accountRef,
      window_hours: 24,
      human_sessions: sessionCount,
      total_proofs: totalBlocks,
      avg_liveness: Number(avgLiveness.toFixed(3)),
      last_seen_at: lastSeenAt ? new Date(lastSeenAt).toISOString() : null,
      live_now: liveNow,
    });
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

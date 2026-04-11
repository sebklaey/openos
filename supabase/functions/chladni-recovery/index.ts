/**
 * Chladni Recovery Edge Function
 * 
 * Modes:
 * 1. "sync" — Upload flowers from a logged-in session (automatic)
 * 2. "search" — Recovery mode: search ALL vaults for matching flowers
 * 3. "rate-check" — Check if device can attempt recovery (3/24h limit)
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// Recovery thresholds — much stricter than normal login
const RECOVERY_MIN_FLOWERS = 50;
const RECOVERY_CONFIDENCE = 0.98;
const RECOVERY_MATCH_THRESHOLD = 0.95;
const MAX_RECOVERY_PER_DAY = 3;
const RECOVERY_MIN_DURATION = 900; // 15 minutes in seconds

function cosSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    mA += a[i] * a[i];
    mB += b[i] * b[i];
  }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const { mode } = body;

    // ── SYNC: Upload flowers from active session ──
    if (mode === "sync") {
      const { identity_hash, flowers } = body;
      if (!identity_hash || !flowers?.length) {
        return new Response(JSON.stringify({ error: "Missing identity_hash or flowers" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let synced = 0;
      for (const flower of flowers) {
        const { error } = await supabase.from("chladni_flower_vault").upsert({
          identity_hash,
          flower_id: flower.id,
          fingerprint: flower.fingerprint,
          modes: flower.modes,
          signature: flower.signature || null,
          session_events: flower.sessionEvents || 0,
          session_duration: flower.sessionDuration || 0,
        }, { onConflict: "identity_hash,flower_id" });
        if (!error) synced++;
      }

      return new Response(JSON.stringify({ synced, total: flowers.length }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── RATE-CHECK: Can this device attempt recovery? ──
    if (mode === "rate-check") {
      const { device_hash } = body;
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from("recovery_attempts")
        .select("*", { count: "exact", head: true })
        .eq("device_hash", device_hash)
        .gte("created_at", since);

      return new Response(JSON.stringify({
        allowed: (count || 0) < MAX_RECOVERY_PER_DAY,
        attempts_remaining: MAX_RECOVERY_PER_DAY - (count || 0),
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── SEARCH: Recovery mode — match flowers against ALL stored vaults ──
    if (mode === "search") {
      const { device_hash, flowers, duration_seconds } = body;
      if (!device_hash || !flowers?.length) {
        return new Response(JSON.stringify({ error: "Missing data" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Rate limit check
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count: recentAttempts } = await supabase
        .from("recovery_attempts")
        .select("*", { count: "exact", head: true })
        .eq("device_hash", device_hash)
        .gte("created_at", since);
      
      if ((recentAttempts || 0) >= MAX_RECOVERY_PER_DAY) {
        return new Response(JSON.stringify({ 
          error: "Rate limit: max 3 recovery attempts per 24h",
          retry_after_hours: 24,
        }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Duration check
      if ((duration_seconds || 0) < RECOVERY_MIN_DURATION) {
        return new Response(JSON.stringify({
          error: `Minimum ${RECOVERY_MIN_DURATION}s observation required`,
          current: duration_seconds,
          required: RECOVERY_MIN_DURATION,
        }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Flower count check
      if (flowers.length < RECOVERY_MIN_FLOWERS) {
        return new Response(JSON.stringify({
          error: `Minimum ${RECOVERY_MIN_FLOWERS} flowers required`,
          current: flowers.length,
          required: RECOVERY_MIN_FLOWERS,
        }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Load ALL stored flower vaults from DB
      const { data: storedFlowers } = await supabase
        .from("chladni_flower_vault")
        .select("identity_hash, flower_id, fingerprint");

      if (!storedFlowers?.length) {
        // Log attempt
        await supabase.from("recovery_attempts").insert({
          device_hash,
          flowers_generated: flowers.length,
          flowers_matched: 0,
          confidence: 0,
          status: "failed",
          duration_seconds: duration_seconds || 0,
        });
        return new Response(JSON.stringify({ found: false, reason: "No stored flowers in system" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Group by identity
      const identityFlowers: Record<string, { flower_id: string; fingerprint: number[] }[]> = {};
      for (const sf of storedFlowers) {
        if (!identityFlowers[sf.identity_hash]) identityFlowers[sf.identity_hash] = [];
        identityFlowers[sf.identity_hash].push({ flower_id: sf.flower_id, fingerprint: sf.fingerprint });
      }

      // Match each recovery flower against each identity's stored flowers
      let bestIdentity = "";
      let bestMatchCount = 0;
      let bestConfidence = 0;

      for (const [identityHash, stored] of Object.entries(identityFlowers)) {
        const matched = new Set<string>();
        
        for (const recoveryFlower of flowers) {
          for (const storedFlower of stored) {
            if (matched.has(storedFlower.flower_id)) continue;
            const sim = cosSim(recoveryFlower.fingerprint, storedFlower.fingerprint);
            if (sim >= RECOVERY_MATCH_THRESHOLD) {
              matched.add(storedFlower.flower_id);
              break;
            }
          }
        }

        const n = matched.size;
        if (n > bestMatchCount) {
          // Confidence: 10=30%, 25=70%, 50=98%, 75+=99.5%
          const confidence = Math.min(0.999, 1 - Math.pow(0.6, n / 5) * 0.8);
          bestMatchCount = n;
          bestConfidence = confidence;
          bestIdentity = identityHash;
        }
      }

      const success = bestMatchCount >= RECOVERY_MIN_FLOWERS && bestConfidence >= RECOVERY_CONFIDENCE;

      // Log attempt
      await supabase.from("recovery_attempts").insert({
        device_hash,
        matched_identity: success ? bestIdentity : null,
        flowers_generated: flowers.length,
        flowers_matched: bestMatchCount,
        confidence: bestConfidence,
        status: success ? "success" : "failed",
        duration_seconds: duration_seconds || 0,
      });

      if (success) {
        return new Response(JSON.stringify({
          found: true,
          identity_hash: bestIdentity,
          matched_flowers: bestMatchCount,
          confidence: bestConfidence,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      return new Response(JSON.stringify({
        found: false,
        best_match: bestMatchCount,
        best_confidence: bestConfidence,
        required_flowers: RECOVERY_MIN_FLOWERS,
        required_confidence: RECOVERY_CONFIDENCE,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ error: "Unknown mode" }), {
      status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

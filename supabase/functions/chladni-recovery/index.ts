/**
 * Chladni Recovery Edge Function
 * 
 * PRIVACY: Only fingerprint HASHES are stored server-side.
 * Raw behavioral data never leaves the client.
 * 
 * Modes:
 * 1. "sync" — Upload flower hashes from a logged-in session
 * 2. "search" — Recovery: client sends flowers, server returns matching hashes
 * 3. "rate-check" — Check rate limit for device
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

const MAX_RECOVERY_PER_DAY = 3;
const RECOVERY_MIN_DURATION = 900;
const RECOVERY_MIN_HASHES = 50;
const RECOVERY_CONFIDENCE = 0.98;

/** SHA-256 hash a string */
async function sha256(data: string): Promise<string> {
  const encoded = new TextEncoder().encode(data);
  const buf = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const { mode } = body;

    // ── SYNC: Store flower HASHES (not raw data) ──
    if (mode === "sync") {
      const { identity_hash, flower_hashes } = body;
      if (!identity_hash || !flower_hashes?.length) {
        return new Response(JSON.stringify({ error: "Missing identity_hash or flower_hashes" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let synced = 0;
      for (const entry of flower_hashes) {
        const { error } = await supabase.from("chladni_flower_vault").upsert({
          identity_hash,
          flower_id: entry.flower_id,
          fingerprint_hash: entry.fingerprint_hash,
          signature: entry.signature || null,
          session_events: entry.session_events || 0,
          session_duration: entry.session_duration || 0,
        }, { onConflict: "identity_hash,flower_id" });
        if (!error) synced++;
      }

      return new Response(JSON.stringify({ synced, total: flower_hashes.length }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── RATE-CHECK ──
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

    // ── SEARCH: Client sends fingerprint hashes, server matches against stored hashes ──
    // No raw behavioral data is sent — only hashes for comparison
    if (mode === "search") {
      const { device_hash, recovery_hashes, duration_seconds } = body;
      if (!device_hash || !recovery_hashes?.length) {
        return new Response(JSON.stringify({ error: "Missing data" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Rate limit
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count: recentAttempts } = await supabase
        .from("recovery_attempts")
        .select("*", { count: "exact", head: true })
        .eq("device_hash", device_hash)
        .gte("created_at", since);
      
      if ((recentAttempts || 0) >= MAX_RECOVERY_PER_DAY) {
        return new Response(JSON.stringify({ error: "Rate limit", retry_after_hours: 24 }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if ((duration_seconds || 0) < RECOVERY_MIN_DURATION) {
        return new Response(JSON.stringify({ error: `Min ${RECOVERY_MIN_DURATION}s required`, current: duration_seconds }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (recovery_hashes.length < RECOVERY_MIN_HASHES) {
        return new Response(JSON.stringify({ error: `Min ${RECOVERY_MIN_HASHES} hashes required`, current: recovery_hashes.length }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Load all stored hashes
      const { data: storedEntries } = await supabase
        .from("chladni_flower_vault")
        .select("identity_hash, fingerprint_hash");

      if (!storedEntries?.length) {
        await supabase.from("recovery_attempts").insert({
          device_hash, flowers_generated: recovery_hashes.length,
          flowers_matched: 0, confidence: 0, status: "failed",
          duration_seconds: duration_seconds || 0,
        });
        return new Response(JSON.stringify({ found: false, reason: "No stored data" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Group stored hashes by identity
      const byIdentity: Record<string, Set<string>> = {};
      for (const e of storedEntries) {
        if (!byIdentity[e.identity_hash]) byIdentity[e.identity_hash] = new Set();
        byIdentity[e.identity_hash].add(e.fingerprint_hash);
      }

      // Match: exact hash comparison (no raw data needed)
      const recoveryHashSet = new Set(recovery_hashes as string[]);
      let bestIdentity = "";
      let bestMatchCount = 0;

      for (const [identityHash, storedHashes] of Object.entries(byIdentity)) {
        let matched = 0;
        for (const h of recoveryHashSet) {
          if (storedHashes.has(h)) matched++;
        }
        if (matched > bestMatchCount) {
          bestMatchCount = matched;
          bestIdentity = identityHash;
        }
      }

      // Confidence: 10=30%, 25=70%, 50=98%, 75+=99.5%
      const confidence = bestMatchCount > 0 
        ? Math.min(0.999, 1 - Math.pow(0.6, bestMatchCount / 5) * 0.8)
        : 0;
      const success = bestMatchCount >= RECOVERY_MIN_HASHES && confidence >= RECOVERY_CONFIDENCE;

      await supabase.from("recovery_attempts").insert({
        device_hash,
        matched_identity: success ? bestIdentity : null,
        flowers_generated: recovery_hashes.length,
        flowers_matched: bestMatchCount,
        confidence,
        status: success ? "success" : "failed",
        duration_seconds: duration_seconds || 0,
      });

      if (success) {
        return new Response(JSON.stringify({
          found: true, identity_hash: bestIdentity,
          matched_flowers: bestMatchCount, confidence,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      return new Response(JSON.stringify({
        found: false, best_match: bestMatchCount, best_confidence: confidence,
        required_flowers: RECOVERY_MIN_HASHES, required_confidence: RECOVERY_CONFIDENCE,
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

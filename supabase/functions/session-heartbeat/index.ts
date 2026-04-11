/**
 * session-heartbeat — Cross-Browser Session Detection & Data Fusion
 * 
 * Each browser tab sends a heartbeat every 30s with its behavioral vector.
 * The function detects when the SAME device (by IP) has multiple browser
 * sessions open simultaneously, and returns the merged behavioral data
 * from ALL active sessions on that device.
 * 
 * This enables: 1 device · multiple browsers → 1 fused identity
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const BodySchema = z.object({
  session_id: z.string().min(3),
  identity_hash: z.string().optional().default(""),
  browser_fingerprint: z.string().optional().default(""),
  device_key: z.string().optional().default(""),
  fallback_keys: z.array(z.string()).optional().default([]),
  behavioral_vector: z.array(z.number()).optional().default([]),
  recovery_mode: z.boolean().optional().default(false),
});

function uniqueKeys(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

// Cosine similarity for vector fusion
function cosSim(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

// Merge multiple behavioral vectors into one fused vector
function fuseVectors(vectors: number[][]): number[] {
  if (!vectors.length) return [];
  const dim = vectors[0].length;
  const fused = new Array(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) fused[i] += v[i];
  }
  for (let i = 0; i < dim; i++) fused[i] /= vectors.length;
  return fused;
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
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400, headers: corsHeaders });
  }

  const deviceIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || req.headers.get("cf-connecting-ip")
    || req.headers.get("x-real-ip")
    || "unknown";

  const userAgent = req.headers.get("user-agent") || "";
  const now = new Date().toISOString();
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const stableDeviceKey = body.device_key || body.browser_fingerprint || "";
  const lookupKeys = uniqueKeys([stableDeviceKey, ...body.fallback_keys]);

  // Upsert this session's heartbeat
  const { error: upsertErr } = await supabase
    .from("active_sessions")
    .upsert({
      session_id: body.session_id,
      identity_hash: body.identity_hash,
      device_ip: deviceIp,
      user_agent: userAgent,
      browser_fingerprint: stableDeviceKey || body.browser_fingerprint,
      behavioral_vector: body.behavioral_vector,
      last_heartbeat: now,
    }, { onConflict: "session_id" });

  if (upsertErr) {
    console.error("Upsert error:", upsertErr);
  }

  // Clean up dead sessions (no heartbeat for > 5 minutes)
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  await supabase
    .from("active_sessions")
    .delete()
    .lt("created_at", thirtyDaysAgo);

  await supabase
    .from("active_sessions")
    .delete()
    .lt("last_heartbeat", fiveMinAgo)
    .eq("identity_hash", "");

  // Find all active sessions from the same canonical device key, then fall back to IP for legacy clients.
  let siblings: any[] | null = null;
  if (lookupKeys.length > 0) {
    const { data } = await supabase
      .from("active_sessions")
      .select("session_id, identity_hash, browser_fingerprint, behavioral_vector, user_agent")
      .in("browser_fingerprint", lookupKeys)
      .gte("last_heartbeat", fiveMinAgo);

    siblings = data || null;
  }

  if (!siblings || siblings.length === 0) {
    const { data } = await supabase
      .from("active_sessions")
      .select("session_id, identity_hash, browser_fingerprint, behavioral_vector, user_agent")
      .eq("device_ip", deviceIp)
      .gte("last_heartbeat", fiveMinAgo);

    siblings = data || null;
  }

  const activeSiblings = (siblings || []).filter(s => s.session_id !== body.session_id);
  const allSessions = siblings || [];

  // Fuse vectors from all active sessions on this device
  const vectors = allSessions
    .map(s => s.behavioral_vector as number[])
    .filter(v => v && v.length > 0);

  const fusedVector = fuseVectors(vectors);

  // Calculate cross-browser similarity
  let crossBrowserSimilarity = 0;
  if (vectors.length >= 2) {
    let totalSim = 0, count = 0;
    for (let i = 0; i < vectors.length; i++) {
      for (let j = i + 1; j < vectors.length; j++) {
        totalSim += cosSim(vectors[i], vectors[j]);
        count++;
      }
    }
    crossBrowserSimilarity = count > 0 ? totalSim / count : 0;
  }

  // Recovery mode: find known identity for this device IP
  let knownIdentity: string | null = null;
  if (body.recovery_mode && !body.identity_hash) {
    if (lookupKeys.length > 0) {
      const { data: knownSessions } = await supabase
        .from("active_sessions")
        .select("identity_hash")
        .in("browser_fingerprint", lookupKeys)
        .neq("identity_hash", "")
        .gte("created_at", thirtyDaysAgo)
        .order("last_heartbeat", { ascending: false })
        .limit(1);

      if (knownSessions && knownSessions.length > 0) {
        knownIdentity = knownSessions[0].identity_hash;
      }
    }

    // Legacy fallback: use IP for older clients that did not send the canonical key.
    if (!knownIdentity) {
      const { data: historicalSessions } = await supabase
        .from("active_sessions")
        .select("identity_hash")
        .eq("device_ip", deviceIp)
        .neq("identity_hash", "")
        .gte("created_at", thirtyDaysAgo)
        .order("last_heartbeat", { ascending: false })
        .limit(1);

      if (historicalSessions && historicalSessions.length > 0) {
        knownIdentity = historicalSessions[0].identity_hash;
      }
    }
  }

  return new Response(JSON.stringify({
    session_id: body.session_id,
    device_ip_hash: deviceIp.replace(/\d/g, "*"),
    active_browsers: allSessions.length,
    sibling_sessions: activeSiblings.map(s => ({
      session_id: s.session_id.slice(0, 8) + "…",
      browser: (s.user_agent || "").split("/")[0]?.slice(0, 20),
      has_vector: (s.behavioral_vector as number[])?.length > 0,
    })),
    cross_browser_similarity: crossBrowserSimilarity,
    fused_vector: fusedVector,
    is_multi_browser: activeSiblings.length > 0,
    known_identity: knownIdentity,
  }), { status: 200, headers: corsHeaders });
});

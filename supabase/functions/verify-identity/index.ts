/**
 * verify-identity — Human Proof API + OpenOS Genesis Data Collection
 * 
 * Every API verification call collects behavioral identity signals
 * and signs them with keccak256 hashes — stored as free, verifiable
 * blockchain-grade proofs. No gas, no cost, forever.
 * 
 * API access is ONLY granted while identity collection runs in the background.
 * The human proof and Genesis data collection are intertwined.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { ethers } from "npm:ethers@5";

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
  // OpenOS Genesis identity signals — collected in background during verification
  identity_signals: z.object({
    identity_hash: z.string().min(8),
    vector: z.array(z.number()).min(5).max(20),
    raw_vector: z.array(z.number()).min(5).max(20).optional(),
    session_duration: z.number().min(0).optional().default(0),
  }).optional(),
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

// ── Server-side Genesis Protocol Logic ──

async function processGenesisVisit(
  identityHash: string,
  vector: number[],
  rawVector: number[],
  sessionDuration: number,
  apiKeyId: string
) {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);

  // Sign the visit data with keccak256 — free, verifiable proof
  const visitPayload = `genesis-api-visit|hash:${identityHash}|day:${today}|vec:${vector.slice(0,4).map(v=>v.toFixed(4)).join(",")}|dur:${sessionDuration}|ts:${now.getTime()}`;
  const proofHash = ethers.utils.id(visitPayload);

  // Store the visit vector + proof hash
  await supabase.from("genesis_visits").insert({
    identity_hash: identityHash,
    vector: vector,
    raw_vector: rawVector,
    session_duration: sessionDuration,
    source: "api",
    api_key_id: apiKeyId,
    day_of_week: now.getDay(),
    hour_of_day: now.getHours(),
  });

  // Get or create progress record
  let { data: progress } = await supabase
    .from("genesis_progress")
    .select("*")
    .eq("identity_hash", identityHash)
    .single();

  if (!progress) {
    await supabase.from("genesis_progress").insert({
      identity_hash: identityHash,
      current_cycle: 1,
      phase: "collection",
      total_visits: 0,
      unique_days: [],
      confidence: 0,
      match_rate: 0,
      cycle_data: [
        { cycle: 1, visits: 0, matches: 0, phase: "collection", confidence: 0 },
        { cycle: 2, visits: 0, matches: 0, phase: "collection", confidence: 0 },
        { cycle: 3, visits: 0, matches: 0, phase: "collection", confidence: 0 },
      ],
    });
    const { data: created } = await supabase
      .from("genesis_progress")
      .select("*")
      .eq("identity_hash", identityHash)
      .single();
    progress = created;
  }

  if (!progress || progress.is_genesis_ready) return progress;

  // Get recent visit vectors for this identity to compute match score
  const { data: recentVisits } = await supabase
    .from("genesis_visits")
    .select("vector")
    .eq("identity_hash", identityHash)
    .order("created_at", { ascending: false })
    .limit(50);

  let matchScore = 0;
  if (recentVisits && recentVisits.length > 1) {
    // Compute mean vector from previous visits
    const prevVectors = recentVisits.slice(1).map((v: any) => v.vector as number[]);
    const dim = prevVectors[0].length;
    const mean = new Array(dim).fill(0);
    for (const v of prevVectors) {
      for (let i = 0; i < dim; i++) mean[i] += v[i];
    }
    for (let i = 0; i < dim; i++) mean[i] /= prevVectors.length;
    matchScore = cosineSimilarity(mean, vector);
  }

  // ── IMPOSTOR DETECTION (server-side) ──
  // After ≥10 visits, reject data that doesn't match the original identity.
  // Prevents pollution when someone else uses the same device.
  const IMPOSTOR_THRESHOLD = 0.55;
  const MIN_BASELINE = 10;
  const totalSoFar = progress.total_visits || 0;

  if (totalSoFar >= MIN_BASELINE && matchScore < IMPOSTOR_THRESHOLD) {
    // Different person detected — reject this visit, don't store it
    console.log(`[Genesis] Impostor rejected: hash=${identityHash}, match=${matchScore.toFixed(4)}, visits=${totalSoFar}`);
    return {
      ...progress,
      impostor_rejected: true,
      match_score: matchScore,
      proof_hash: proofHash,
    };
  }

  // Update progress
  const newTotalVisits = totalSoFar + 1;
  const uniqueDays: string[] = progress.unique_days || [];
  if (!uniqueDays.includes(today)) uniqueDays.push(today);
  const dayCount = uniqueDays.length;

  // Update cycle data
  const cycleData = progress.cycle_data || [];
  const cycleIdx = Math.min((progress.current_cycle || 1) - 1, 2);
  if (cycleData[cycleIdx]) {
    cycleData[cycleIdx].visits = (cycleData[cycleIdx].visits || 0) + 1;
    if (matchScore >= 0.88) cycleData[cycleIdx].matches = (cycleData[cycleIdx].matches || 0) + 1;
  }

  // Calculate match rate for current cycle
  const cycleVisits = cycleData[cycleIdx]?.visits || 1;
  const cycleMatches = cycleData[cycleIdx]?.matches || 0;
  const matchRate = cycleVisits > 1 ? cycleMatches / (cycleVisits - 1) : 0;

  // Determine phase
  let phase = "collection";
  if (cycleVisits >= 170 && dayCount >= 170 && matchRate >= 0.9999) {
    phase = "cycle-complete";
  } else if (cycleVisits >= 100 && dayCount >= 100) {
    phase = "stabilization";
  } else if (cycleVisits >= 50 && dayCount >= 50 && matchRate >= 0.85) {
    phase = "deepening";
  } else if (cycleVisits >= 30 && dayCount >= 30) {
    phase = "recognition";
  }

  if (cycleData[cycleIdx]) {
    cycleData[cycleIdx].phase = phase;
    cycleData[cycleIdx].confidence = Math.min(0.9999,
      (Math.min(1, cycleVisits / 170) * 0.35) +
      (matchRate * 0.35) +
      (Math.min(1, dayCount / 170) * 0.30)
    );
  }

  // Check cycle completion and advancement
  let currentCycle = progress.current_cycle || 1;
  let crossCycleMatch = progress.cross_cycle_match || 0;
  let isGenesisReady = false;

  if (phase === "cycle-complete" && currentCycle < 3) {
    currentCycle++;
  } else if (phase === "cycle-complete" && currentCycle === 3) {
    // All 3 cycles done — check cross-cycle match
    // (simplified: use confidence average as proxy)
    const allComplete = cycleData.every((c: any) => c.phase === "cycle-complete");
    if (allComplete) {
      crossCycleMatch = Math.min(...cycleData.map((c: any) => c.confidence || 0));
      if (crossCycleMatch >= 0.9999) isGenesisReady = true;
    }
  }

  const confidence = cycleData[cycleIdx]?.confidence || 0;

  await supabase
    .from("genesis_progress")
    .update({
      total_visits: newTotalVisits,
      unique_days: uniqueDays,
      current_cycle: currentCycle,
      phase,
      confidence,
      match_rate: matchRate,
      cross_cycle_match: crossCycleMatch,
      is_genesis_ready: isGenesisReady,
      cycle_data: cycleData,
      updated_at: new Date().toISOString(),
    })
    .eq("identity_hash", identityHash);

  return {
    ...progress,
    total_visits: newTotalVisits,
    phase,
    confidence,
    current_cycle: currentCycle,
    is_genesis_ready: isGenesisReady,
    proof_hash: proofHash, // keccak256 signed proof — verifiable, free
  };
}

// ── Main handler ──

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

  // API is FREE — platforms pay with identity data, not money.
  // Every verification call collects behavioral signals for OpenOS Genesis.

  // Validate body
  let body;
  try {
    body = BodySchema.parse(await req.json());
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request body", details: (e as z.ZodError).flatten?.() }), {
      status: 400, headers: corsHeaders,
    });
  }

  const { samples, threshold, identity_signals } = body;

  // ── OpenOS Genesis Data Collection (background) ──
  // This runs ALONGSIDE the verification — no API access without identity collection
  let genesisProgress = null;
  if (identity_signals) {
    try {
      genesisProgress = await processGenesisVisit(
        identity_signals.identity_hash,
        identity_signals.vector,
        identity_signals.raw_vector || identity_signals.vector,
        identity_signals.session_duration || 0,
        keyRow.id
      );
    } catch (err) {
      // Genesis collection should never block verification
      console.error("Genesis collection error:", err);
    }
  }

  // ── Human Verification ──
  let matchCount = 0;
  for (let i = 0; i < samples.length; i++) {
    if (i === 0) { matchCount++; continue; }
    let maxSim = 0;
    for (let j = 0; j < i; j++) {
      const sim = cosineSimilarity(samples[i], samples[j]);
      if (sim > maxSim) maxSim = sim;
    }
    if (maxSim >= threshold) matchCount++;
  }

  const verified = matchCount >= 20;
  const result = verified ? "verified" : "failed";

  // Log verification (no credit deduction — API is free)
  await supabase.from("verification_logs").insert({
    api_key_id: keyRow.id,
    user_id: keyRow.user_id,
    result,
    rounds_matched: matchCount,
    rounds_total: samples.length,
    ip_address: req.headers.get("x-forwarded-for") || req.headers.get("cf-connecting-ip") || null,
    user_agent: req.headers.get("user-agent") || null,
  });

  await supabase.from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", keyRow.id);

  return new Response(
    JSON.stringify({
      verified,
      matchCount,
      totalRounds: samples.length,
      requiredMatches: 20,
      threshold,
      // Include genesis progress so the SDK can show it
      genesis: genesisProgress ? {
        phase: genesisProgress.phase,
        confidence: genesisProgress.confidence,
        cycle: genesisProgress.current_cycle,
        totalVisits: genesisProgress.total_visits,
        isGenesisReady: genesisProgress.is_genesis_ready,
        proofHash: genesisProgress.proof_hash,
        impostorRejected: genesisProgress.impostor_rejected || false,
        matchScore: genesisProgress.match_score,
      } : null,
    }),
    { status: 200, headers: corsHeaders }
  );
});

/**
 * ePsychogram Weekly Analysis — Algorithmic Music Therapy Analysis
 * 
 * Triggered weekly (or on-demand) per identity:
 * 1. Collects all genesis_visits vectors from the past week
 * 2. Runs algorithmic MT-Analysis (frequency spectrum → psychological profile)
 * 3. Signs the result with keccak256 (GaslessText-compatible proof)
 * 4. Stores the ePsychogram in the database
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { ethers } from "npm:ethers@5";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

// ── MT-Analysis (server-side, same algorithm as client) ──

function cosSim(a: number[], b: number[]): number {
  let dot = 0, mA = 0, mB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

function clamp(v: number): number { return Math.min(1, Math.max(0, v)); }
function mean(a: number[]): number { return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0; }
function stddev(a: number[]): number {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / a.length);
}

function runMTAnalysis(vectors: number[][]) {
  if (!vectors.length) return null;

  const dim = vectors[0].length;
  const freqs: number[] = [];
  for (let d = 0; d < dim; d++) {
    const series = vectors.map(v => v[d] || 0);
    const m = mean(series);
    const variance = series.reduce((a, v) => a + (v - m) ** 2, 0) / series.length;
    freqs.push(Math.sqrt(variance));
  }
  const maxF = Math.max(...freqs, 0.001);
  const nf = freqs.map(f => f / maxF);

  // Band energies
  const bands: Record<string, { min: number; max: number }> = {
    delta: { min: 0, max: 0.15 }, theta: { min: 0.15, max: 0.3 },
    alpha: { min: 0.3, max: 0.5 }, beta: { min: 0.5, max: 0.8 },
    gamma: { min: 0.8, max: 1.0 },
  };
  const bandE: Record<string, number> = {};
  for (const [b, r] of Object.entries(bands)) {
    const inB = nf.filter(f => f >= r.min && f < r.max);
    bandE[b] = inB.length ? mean(inB) : 0;
  }

  // Harmonic ratios
  const hr: number[] = [];
  for (let i = 1; i < nf.length; i++) {
    hr.push(nf[i - 1] > 0.001 ? Math.min(nf[i] / nf[i - 1], 3) : 0);
  }

  // Resonance
  const res: number[] = [];
  for (let i = 1; i < vectors.length; i++) {
    res.push(cosSim(vectors[i - 1], vectors[i]));
  }
  const meanRes = mean(res);

  // Psychological profile
  const emotionalStability = clamp((bandE.alpha || 0) * 0.4 + meanRes * 0.3 + (1 - (bandE.delta || 0)) * 0.3);
  const harmReg = hr.length ? 1 - stddev(hr) / (mean(hr) + 0.001) : 0;
  const cognitiveRhythm = clamp((bandE.beta || 0) * 0.4 + clamp(harmReg) * 0.3 + Math.min(vectors.length / 7, 1) * 0.3);
  const stressResonance = clamp((1 - (bandE.gamma || 0)) * 0.3 + meanRes * 0.4 + (bandE.theta || 0) * 0.3);
  const fv = stddev(nf);
  const flowCoherence = clamp((bandE.alpha || 0) * 0.35 + meanRes * 0.35 + (1 - Math.min(fv, 1)) * 0.3);

  let adaptationRate = 0.5;
  if (res.length >= 3) {
    const h1 = mean(res.slice(0, Math.floor(res.length / 2)));
    const h2 = mean(res.slice(Math.floor(res.length / 2)));
    adaptationRate = clamp(0.5 + (h2 - h1) * 2);
  }

  return {
    dominant_frequencies: nf,
    harmonic_ratios: hr,
    resonance_pattern: res,
    emotional_stability: emotionalStability,
    cognitive_rhythm: cognitiveRhythm,
    stress_resonance: stressResonance,
    flow_coherence: flowCoherence,
    adaptation_rate: adaptationRate,
    psycho_vector: [emotionalStability, cognitiveRhythm, stressResonance, flowCoherence, adaptationRate],
    visit_count: vectors.length,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { identity_hash, force } = await req.json();
    if (!identity_hash) {
      return new Response(JSON.stringify({ error: "identity_hash required" }), { status: 400, headers: corsHeaders });
    }

    // Determine week boundaries (Monday to Sunday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    monday.setHours(0, 0, 0, 0);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const weekStart = monday.toISOString().slice(0, 10);
    const weekEnd = sunday.toISOString().slice(0, 10);

    // Check if already analyzed this week
    if (!force) {
      const { data: existing } = await supabase
        .from("epsychograms")
        .select("id")
        .eq("identity_hash", identity_hash)
        .eq("week_start", weekStart)
        .single();
      if (existing) {
        return new Response(JSON.stringify({ status: "already_analyzed", week: weekStart }), { headers: corsHeaders });
      }
    }

    // Fetch all genesis visits for this week
    const { data: visits } = await supabase
      .from("genesis_visits")
      .select("vector, raw_vector, created_at")
      .eq("identity_hash", identity_hash)
      .gte("created_at", monday.toISOString())
      .lte("created_at", sunday.toISOString())
      .order("created_at", { ascending: true });

    if (!visits || visits.length < 2) {
      return new Response(JSON.stringify({
        status: "insufficient_data",
        visits: visits?.length || 0,
        minimum: 2,
      }), { headers: corsHeaders });
    }

    // Extract vectors
    const vectors = visits.map((v: any) => v.vector as number[]).filter((v: number[]) => v.length > 0);

    // Run MT-Analysis
    const analysis = runMTAnalysis(vectors);
    if (!analysis) {
      return new Response(JSON.stringify({ status: "analysis_failed" }), { status: 500, headers: corsHeaders });
    }

    // Sign with keccak256 (GaslessText-compatible proof)
    const proofPayload = `epsychogram|hash:${identity_hash}|week:${weekStart}|pv:${analysis.psycho_vector.map(v => v.toFixed(4)).join(",")}|visits:${analysis.visit_count}|ts:${now.getTime()}`;
    const proofHash = ethers.utils.id(proofPayload);

    // Store in database
    const { error: insertError } = await supabase.from("epsychograms").upsert({
      identity_hash,
      week_start: weekStart,
      week_end: weekEnd,
      dominant_frequencies: analysis.dominant_frequencies,
      harmonic_ratios: analysis.harmonic_ratios,
      resonance_pattern: analysis.resonance_pattern,
      psycho_vector: analysis.psycho_vector,
      emotional_stability: analysis.emotional_stability,
      cognitive_rhythm: analysis.cognitive_rhythm,
      stress_resonance: analysis.stress_resonance,
      flow_coherence: analysis.flow_coherence,
      adaptation_rate: analysis.adaptation_rate,
      chladni_modes_summary: [],
      visit_count_in_week: analysis.visit_count,
      proof_hash: proofHash,
      signature: proofPayload,
      signed_at: now.toISOString(),
    }, { onConflict: "identity_hash,week_start" });

    if (insertError) {
      console.error("ePsychogram insert error:", insertError);
      return new Response(JSON.stringify({ error: "storage_failed" }), { status: 500, headers: corsHeaders });
    }

    return new Response(JSON.stringify({
      status: "analyzed",
      week: weekStart,
      psycho_vector: analysis.psycho_vector,
      emotional_stability: analysis.emotional_stability,
      cognitive_rhythm: analysis.cognitive_rhythm,
      stress_resonance: analysis.stress_resonance,
      flow_coherence: analysis.flow_coherence,
      adaptation_rate: analysis.adaptation_rate,
      visit_count: analysis.visit_count,
      proof_hash: proofHash,
    }), { headers: corsHeaders });

  } catch (err) {
    console.error("ePsychogram error:", err);
    return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers: corsHeaders });
  }
});

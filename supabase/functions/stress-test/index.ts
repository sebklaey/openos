/**
 * stress-test — Cold-Start Precision Recognition Test
 * 
 * System starts at ZERO and must recognize ALL identity vectors
 * (EDNA, Chladni, ePsychogram) within 2 seconds with 100% accuracy.
 * 
 * 20 tests per day, 1 day per week — distributed randomly.
 * Errors are analyzed and patterns improved.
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

function cosSim(a: number[], b: number[]): number {
  let dot = 0, mA = 0, mB = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

interface StressTestInput {
  identity_hash: string;
  test_number: number;
  // Cold-start vectors — freshly captured, system knows nothing
  fresh_edna_vector: number[];
  fresh_chladni_modes: Array<{ n: number; m: number; a: number; p: number }>;
  fresh_psycho_signals?: number[];
  capture_time_ms: number; // How long the client took to capture
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const input: StressTestInput = await req.json();
    const { identity_hash, test_number, fresh_edna_vector, fresh_chladni_modes, capture_time_ms } = input;

    if (!identity_hash || !fresh_edna_vector?.length) {
      return new Response(JSON.stringify({ error: "identity_hash and fresh_edna_vector required" }), { status: 400, headers: corsHeaders });
    }

    const startTime = performance.now();

    // ── Get stored baseline vectors ──
    // Fetch the MEAN vector from genesis_visits (last 50)
    const { data: visits } = await supabase
      .from("genesis_visits")
      .select("vector")
      .eq("identity_hash", identity_hash)
      .order("created_at", { ascending: false })
      .limit(50);

    if (!visits || visits.length < 5) {
      return new Response(JSON.stringify({
        error: "insufficient_baseline",
        visits: visits?.length || 0,
        minimum: 5,
      }), { status: 400, headers: corsHeaders });
    }

    // Compute mean baseline vector
    const baselineVectors = visits.map((v: any) => v.vector as number[]);
    const dim = baselineVectors[0].length;
    const meanVector = new Array(dim).fill(0);
    for (const v of baselineVectors) {
      for (let i = 0; i < dim; i++) meanVector[i] += v[i];
    }
    for (let i = 0; i < dim; i++) meanVector[i] /= baselineVectors.length;

    // ── EDNA Vector Match (cold-start) ──
    const ednaSimilarity = cosSim(meanVector, fresh_edna_vector);
    const ednaMatched = ednaSimilarity >= 0.88;

    // ── Chladni Modes Match ──
    // Compare mode fingerprint (n,m pairs sorted by amplitude)
    let chladniSimilarity = 0;
    let chladniMatched = false;

    // Get recent chladni data from epsychograms
    const { data: epsycho } = await supabase
      .from("epsychograms")
      .select("chladni_modes_summary, psycho_vector")
      .eq("identity_hash", identity_hash)
      .order("week_start", { ascending: false })
      .limit(1);

    if (fresh_chladni_modes.length > 0) {
      // Chladni fingerprint: flatten modes to a vector [n1,m1,a1, n2,m2,a2, ...]
      const freshChladniVec = fresh_chladni_modes.flatMap(m => [m.n / 10, m.m / 10, m.a, m.p / Math.PI]);
      const storedModes = (epsycho?.[0]?.chladni_modes_summary as any[]) || [];
      if (storedModes.length > 0) {
        const storedChladniVec = storedModes.flatMap((m: any) => [m.n / 10, m.m / 10, m.a, m.p / Math.PI]);
        // Pad to same length
        const maxLen = Math.max(freshChladniVec.length, storedChladniVec.length);
        while (freshChladniVec.length < maxLen) freshChladniVec.push(0);
        while (storedChladniVec.length < maxLen) storedChladniVec.push(0);
        chladniSimilarity = cosSim(freshChladniVec, storedChladniVec);
        chladniMatched = chladniSimilarity >= 0.85;
      } else {
        // No stored Chladni data yet — pass by default
        chladniSimilarity = 1;
        chladniMatched = true;
      }
    } else {
      chladniSimilarity = 1;
      chladniMatched = true;
    }

    // ── Psycho Vector Match ──
    let psychoSimilarity = 0;
    let psychoMatched = false;
    const storedPsycho = (epsycho?.[0]?.psycho_vector as number[]) || [];
    const freshPsycho = input.fresh_psycho_signals || [];

    if (freshPsycho.length > 0 && storedPsycho.length > 0) {
      psychoSimilarity = cosSim(storedPsycho, freshPsycho);
      psychoMatched = psychoSimilarity >= 0.80;
    } else {
      // No psycho data yet — pass by default
      psychoSimilarity = 1;
      psychoMatched = true;
    }

    const recognitionTime = performance.now() - startTime + capture_time_ms;
    const overallAccuracy = (ednaSimilarity * 0.5 + chladniSimilarity * 0.25 + psychoSimilarity * 0.25);
    const passed = ednaMatched && chladniMatched && psychoMatched && recognitionTime <= 2000;

    // Error analysis
    const errorAnalysis: Record<string, any> = {};
    if (!ednaMatched) errorAnalysis.edna = { expected: 0.88, got: ednaSimilarity, gap: 0.88 - ednaSimilarity };
    if (!chladniMatched) errorAnalysis.chladni = { expected: 0.85, got: chladniSimilarity };
    if (!psychoMatched) errorAnalysis.psycho = { expected: 0.80, got: psychoSimilarity };
    if (recognitionTime > 2000) errorAnalysis.timeout = { limit_ms: 2000, actual_ms: recognitionTime };

    // Week boundaries
    const now = new Date();
    const dayOfWeek = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));
    monday.setHours(0, 0, 0, 0);
    const weekStart = monday.toISOString().slice(0, 10);

    // Store individual test result
    await supabase.from("stress_tests").insert({
      identity_hash,
      week_start: weekStart,
      test_number: Math.min(test_number, 20),
      recognition_time_ms: recognitionTime,
      passed,
      edna_vector_matched: ednaMatched,
      chladni_matched: chladniMatched,
      psycho_vector_matched: psychoMatched,
      edna_similarity: ednaSimilarity,
      chladni_similarity: chladniSimilarity,
      psycho_similarity: psychoSimilarity,
      overall_accuracy: overallAccuracy,
      error_analysis: errorAnalysis,
    });

    // Update weekly summary
    const { data: weekTests } = await supabase
      .from("stress_tests")
      .select("passed, recognition_time_ms, edna_similarity, chladni_similarity, psycho_similarity, overall_accuracy")
      .eq("identity_hash", identity_hash)
      .eq("week_start", weekStart);

    if (weekTests) {
      const completed = weekTests.length;
      const passedCount = weekTests.filter((t: any) => t.passed).length;
      const times = weekTests.map((t: any) => t.recognition_time_ms);
      const avgTime = times.reduce((a: number, b: number) => a + b, 0) / times.length;

      // Pattern improvements: identify which signals need work
      const improvements: string[] = [];
      const avgEdna = weekTests.reduce((a: number, t: any) => a + t.edna_similarity, 0) / completed;
      const avgChladni = weekTests.reduce((a: number, t: any) => a + t.chladni_similarity, 0) / completed;
      const avgPsycho = weekTests.reduce((a: number, t: any) => a + t.psycho_similarity, 0) / completed;

      if (avgEdna < 0.92) improvements.push(`EDNA accuracy low: ${(avgEdna * 100).toFixed(1)}%`);
      if (avgChladni < 0.90) improvements.push(`Chladni accuracy low: ${(avgChladni * 100).toFixed(1)}%`);
      if (avgPsycho < 0.85) improvements.push(`Psycho accuracy low: ${(avgPsycho * 100).toFixed(1)}%`);
      if (avgTime > 1500) improvements.push(`Recognition too slow: ${avgTime.toFixed(0)}ms`);

      const proofPayload = `stress-test-week|hash:${identity_hash}|week:${weekStart}|passed:${passedCount}/${completed}|acc:${(avgEdna * 100).toFixed(1)}|ts:${now.getTime()}`;
      const proofHash = ethers.utils.id(proofPayload);

      await supabase.from("stress_test_weeks").upsert({
        identity_hash,
        week_start: weekStart,
        tests_completed: completed,
        tests_passed: passedCount,
        average_recognition_ms: avgTime,
        best_recognition_ms: Math.min(...times),
        worst_recognition_ms: Math.max(...times),
        overall_accuracy: weekTests.reduce((a: number, t: any) => a + t.overall_accuracy, 0) / completed,
        edna_accuracy: avgEdna,
        chladni_accuracy: avgChladni,
        psycho_accuracy: avgPsycho,
        pattern_improvements: improvements,
        accuracy_trend: passedCount / completed,
        proof_hash: proofHash,
        updated_at: now.toISOString(),
      }, { onConflict: "identity_hash,week_start" });
    }

    return new Response(JSON.stringify({
      passed,
      test_number,
      recognition_time_ms: recognitionTime,
      edna: { matched: ednaMatched, similarity: ednaSimilarity },
      chladni: { matched: chladniMatched, similarity: chladniSimilarity },
      psycho: { matched: psychoMatched, similarity: psychoSimilarity },
      overall_accuracy: overallAccuracy,
      errors: Object.keys(errorAnalysis).length > 0 ? errorAnalysis : null,
      week_start: weekStart,
    }), { headers: corsHeaders });

  } catch (err) {
    console.error("Stress test error:", err);
    return new Response(JSON.stringify({ error: "internal_error" }), { status: 500, headers: corsHeaders });
  }
});

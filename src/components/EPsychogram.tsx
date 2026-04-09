/**
 * ePsychogram — Weekly Music Therapy Psychological Profile Display
 * Shows the algorithmic MT-Analysis results as a radar chart + assessment.
 * Each week's analysis is signed via GaslessText and stored permanently.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { storeHash, SYSTEM_ADDRESS } from "@/lib/gasless-text";
import { generateAssessment, getDominantTrait, type MTAnalysisResult, analyzeMTWeek } from "@/lib/mt-analysis";
import { autoSign } from "@/lib/auto-sign";

interface Props {
  identityHash: string;
  vectors?: number[][];
  chladniModes?: Array<{ n: number; m: number; a: number; p: number }>[];
}

interface EPsychogramData {
  weekStart: string;
  psychoVector: number[];
  emotionalStability: number;
  cognitiveRhythm: number;
  stressResonance: number;
  flowCoherence: number;
  adaptationRate: number;
  visitCount: number;
  proofHash: string | null;
  signedLocally: boolean;
}

const TRAIT_LABELS = [
  "Emotionale Stabilität",
  "Kognitiver Rhythmus",
  "Stressresilienz",
  "Flow-Kohärenz",
  "Adaptationsrate",
];

const TRAIT_COLORS = [
  "hsl(var(--primary))",
  "hsl(180, 80%, 50%)",
  "hsl(120, 60%, 45%)",
  "hsl(280, 70%, 55%)",
  "hsl(40, 90%, 50%)",
];

export default function EPsychogram({ identityHash, vectors, chladniModes }: Props) {
  const [data, setData] = useState<EPsychogramData | null>(null);
  const [history, setHistory] = useState<EPsychogramData[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  // Load latest ePsychogram from server
  const loadData = useCallback(async () => {
    if (!identityHash) return;
    try {
      const { data: rows } = await supabase.functions.invoke("epsychogram-analysis", {
        body: { identity_hash: identityHash },
      });

      if (rows?.status === "analyzed" || rows?.status === "already_analyzed") {
        // Load from DB
        const { data: latest } = await supabase
          .from("epsychograms" as any)
          .select("*")
          .eq("identity_hash", identityHash)
          .order("week_start", { ascending: false })
          .limit(8);

        if (latest && latest.length > 0) {
          const mapped = (latest as any[]).map((r: any) => ({
            weekStart: r.week_start,
            psychoVector: r.psycho_vector || [],
            emotionalStability: r.emotional_stability,
            cognitiveRhythm: r.cognitive_rhythm,
            stressResonance: r.stress_resonance,
            flowCoherence: r.flow_coherence,
            adaptationRate: r.adaptation_rate,
            visitCount: r.visit_count_in_week,
            proofHash: r.proof_hash,
            signedLocally: !!r.signature,
          }));
          setData(mapped[0]);
          setHistory(mapped);
        }
      }
    } catch (err) {
      console.warn("[ePsychogram] Load error:", err);
    } finally {
      setLoading(false);
    }
  }, [identityHash]);

  useEffect(() => { loadData(); }, [loadData]);

  // Run local analysis + GaslessText signing
  const runLocalAnalysis = useCallback(async () => {
    if (!vectors || vectors.length < 2) return;
    setAnalyzing(true);
    try {
      const result = analyzeMTWeek(vectors, chladniModes || []);
      // Sign with GaslessText
      const dataHash = `0x${Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256",
          new TextEncoder().encode(JSON.stringify(result.psychoVector))
        ))
      ).map(b => b.toString(16).padStart(2, "0")).join("")}`;

      await storeHash(SYSTEM_ADDRESS, dataHash);
      autoSign("epsychogram", identityHash, { psychoVector: result.psychoVector, dataHash });

      // Trigger server-side storage
      await supabase.functions.invoke("epsychogram-analysis", {
        body: { identity_hash: identityHash, force: true },
      });

      await loadData();
    } catch (err) {
      console.warn("[ePsychogram] Analysis error:", err);
    } finally {
      setAnalyzing(false);
    }
  }, [vectors, chladniModes, identityHash, loadData]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-border/40 p-4 bg-card/30">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="w-3 h-3 rounded-full border border-primary/40 border-t-transparent animate-spin" />
          ePsychogram wird geladen…
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/40 p-4 bg-card/30 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="text-base">🎵</span>
            ePsychogram
          </h3>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            Wöchentliche MT-Analyse · Chladni-Frequenzmuster · Blockchain-signiert
          </p>
        </div>
        {data?.proofHash && (
          <div className="text-[9px] font-mono text-primary/60 bg-primary/5 px-2 py-1 rounded-lg">
            {data.proofHash.slice(0, 10)}…
          </div>
        )}
      </div>

      {/* Radar / Bar visualization */}
      {data ? (
        <div className="space-y-3">
          {/* Trait bars */}
          <div className="space-y-2">
            {TRAIT_LABELS.map((label, i) => {
              const value = data.psychoVector[i] || 0;
              return (
                <div key={label} className="space-y-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-mono text-foreground/80">{(value * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-secondary/50 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${value * 100}%`,
                        backgroundColor: TRAIT_COLORS[i],
                        opacity: 0.8,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Assessment text */}
          <div className="rounded-xl bg-secondary/20 border border-border/30 p-3">
            <p className="text-[10px] text-foreground/70 leading-relaxed">
              {generateAssessment({
                emotionalStability: data.emotionalStability,
                cognitiveRhythm: data.cognitiveRhythm,
                stressResonance: data.stressResonance,
                flowCoherence: data.flowCoherence,
                adaptationRate: data.adaptationRate,
                dominantFrequencies: [],
                harmonicRatios: [],
                resonancePattern: [],
                bandEnergies: {},
                psychoVector: data.psychoVector,
                chladniModesSummary: [],
                visitCount: data.visitCount,
              })}
            </p>
          </div>

          {/* Week info */}
          <div className="flex justify-between text-[9px] text-muted-foreground">
            <span>Woche: {data.weekStart}</span>
            <span>{data.visitCount} Besuche analysiert</span>
            <span>{data.signedLocally ? "✓ Signiert" : "○ Pending"}</span>
          </div>

          {/* History timeline */}
          {history.length > 1 && (
            <div className="pt-2 border-t border-border/20">
              <div className="text-[9px] text-muted-foreground mb-1.5">Verlauf (letzte {history.length} Wochen)</div>
              <div className="flex gap-1">
                {history.map((h, i) => {
                  const avg = h.psychoVector.length > 0
                    ? h.psychoVector.reduce((a, b) => a + b, 0) / h.psychoVector.length
                    : 0;
                  return (
                    <div
                      key={h.weekStart}
                      className="flex-1 rounded-md transition-all"
                      style={{
                        height: `${Math.max(4, avg * 32)}px`,
                        backgroundColor: i === 0 ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.3)",
                      }}
                      title={`${h.weekStart}: ${(avg * 100).toFixed(0)}%`}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-4 space-y-2">
          <p className="text-[10px] text-muted-foreground">
            Noch keine wöchentliche Analyse verfügbar.
          </p>
          <p className="text-[9px] text-muted-foreground/60">
            Die MT-Analyse startet automatisch nach mindestens 2 Besuchen pro Woche.
          </p>
          {vectors && vectors.length >= 2 && (
            <button
              onClick={runLocalAnalysis}
              disabled={analyzing}
              className="text-[10px] px-3 py-1.5 rounded-lg border border-primary/30 text-primary hover:bg-primary/10 transition-all disabled:opacity-50"
            >
              {analyzing ? "Analysiere…" : "MT-Analyse starten"}
            </button>
          )}
        </div>
      )}

      {/* Dual-track badge */}
      <div className="flex items-center gap-2 pt-1 border-t border-border/20">
        <div className="flex gap-1">
          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">EDNA</span>
          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">ePsycho</span>
        </div>
        <span className="text-[8px] text-muted-foreground">Doppelspur-Identität</span>
      </div>
    </div>
  );
}

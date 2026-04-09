/**
 * TemporalContext — Track 5: Tageszeit- & Stimmungsanalyse
 * 
 * Detects behavioral context (Home/Work/Transit/Outdoor),
 * mood drift, and generates 3x/week rapports for ePsychogram.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useRef, useCallback } from "react";
import {
  recordTemporalSnapshot,
  shouldGenerateRapport,
  generateRapport,
  getLatestRapports,
  getCurrentMoodBaseline,
  getContextDistribution,
  type BehavioralContext,
  type WeeklyRapport,
} from "@/lib/temporal-context";
import { Clock, Brain, MapPin, TrendingUp, FileText, Activity } from "lucide-react";

interface Props {
  ednaConfidence: number;
  chladniCoherence: number;
  waldoCertainty: number;
  interactionRate: number;
  identityHash: string;
}

const CONTEXT_LABELS: Record<BehavioralContext, { label: string; icon: string; color: string }> = {
  home: { label: "Zuhause", icon: "🏠", color: "text-accent" },
  work: { label: "Arbeit", icon: "💼", color: "text-primary" },
  transit: { label: "Unterwegs", icon: "🚃", color: "text-yellow-400" },
  outdoor: { label: "Draussen", icon: "🏔️", color: "text-green-400" },
  unknown: { label: "—", icon: "❓", color: "text-muted-foreground" },
};

const MOOD_LABELS = ["Energie", "Fokus", "Stress", "Ruhe", "Engagement"];
const TREND_LABELS: Record<string, { label: string; color: string }> = {
  improving: { label: "↑ Verbessernd", color: "text-accent" },
  stable: { label: "→ Stabil", color: "text-primary" },
  declining: { label: "↓ Abnehmend", color: "text-yellow-400" },
  volatile: { label: "↕ Volatil", color: "text-destructive" },
};

export default function TemporalContext({ ednaConfidence, chladniCoherence, waldoCertainty, interactionRate, identityHash }: Props) {
  const [currentContext, setCurrentContext] = useState<BehavioralContext>("unknown");
  const [moodVector, setMoodVector] = useState<number[]>([0.5, 0.5, 0.3, 0.5, 0.5]);
  const [moodBaseline, setMoodBaseline] = useState<number[]>([0.5, 0.5, 0.3, 0.5, 0.5]);
  const [rapports, setRapports] = useState<WeeklyRapport[]>([]);
  const [contextDist, setContextDist] = useState<Record<BehavioralContext, number>>({ home: 0, work: 0, transit: 0, outdoor: 0, unknown: 0 });
  const [showRapports, setShowRapports] = useState(false);
  const [latestRapport, setLatestRapport] = useState<WeeklyRapport | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStart = useRef(Date.now());

  const doSnapshot = useCallback(() => {
    if (!identityHash) return;
    const sessionMin = (Date.now() - sessionStart.current) / 60000;
    const result = recordTemporalSnapshot(
      ednaConfidence,
      chladniCoherence,
      waldoCertainty,
      interactionRate,
      0.5,  // scroll pattern placeholder
      0.4,  // typing cadence placeholder
      sessionMin,
    );
    setCurrentContext(result.context);
    setMoodVector(result.moodVector);
    setMoodBaseline(getCurrentMoodBaseline());
    setContextDist(getContextDistribution());

    // Try generating rapport
    if (shouldGenerateRapport()) {
      const rapport = generateRapport();
      if (rapport) {
        setLatestRapport(rapport);
        setRapports(getLatestRapports(5));
      }
    }
  }, [ednaConfidence, chladniCoherence, waldoCertainty, interactionRate, identityHash]);

  useEffect(() => {
    doSnapshot();
    intervalRef.current = setInterval(doSnapshot, 60000); // every minute
    setRapports(getLatestRapports(5));
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [doSnapshot]);

  const ctx = CONTEXT_LABELS[currentContext];
  const totalCtx = Object.values(contextDist).reduce((a, b) => a + b, 0) || 1;

  return (
    <div className="bank-card p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          <span className="text-[11px] font-medium tracking-wide uppercase text-primary/70">
            Track 5 — Temporal Context
          </span>
        </div>
        <div className={`text-[10px] font-medium px-2 py-0.5 rounded-full border border-primary/20 bg-primary/5 ${ctx.color}`}>
          {ctx.icon} {ctx.label}
        </div>
      </div>

      {/* Mood Vector */}
      <div className="space-y-2">
        <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground">
          Stimmungs-Vektor (5D)
        </div>
        <div className="space-y-1.5">
          {MOOD_LABELS.map((label, i) => {
            const val = moodVector[i] || 0;
            const baseline = moodBaseline[i] || 0;
            const isStress = i === 2;
            const barColor = isStress
              ? val > 0.6 ? "bg-destructive" : val > 0.4 ? "bg-yellow-400" : "bg-accent"
              : "bg-primary";
            return (
              <div key={label} className="flex items-center gap-2">
                <span className="text-[9px] text-muted-foreground w-20 text-right">{label}</span>
                <div className="flex-1 h-2 bg-secondary rounded-full relative overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-700 ${barColor}`} style={{ width: `${val * 100}%` }} />
                  <div className="absolute top-0 h-full w-0.5 bg-foreground/30" style={{ left: `${baseline * 100}%` }} title="Baseline" />
                </div>
                <span className="text-[9px] font-mono text-muted-foreground w-10">{(val * 100).toFixed(0)}%</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Context Distribution */}
      <div className="space-y-2">
        <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground">
          Kontext-Verteilung
        </div>
        <div className="flex gap-1 h-3 rounded-full overflow-hidden bg-secondary">
          {(["home", "work", "transit", "outdoor"] as BehavioralContext[]).map(c => {
            const pct = (contextDist[c] / totalCtx) * 100;
            if (pct < 1) return null;
            const colors: Record<string, string> = { home: "bg-accent", work: "bg-primary", transit: "bg-yellow-400", outdoor: "bg-green-400" };
            return <div key={c} className={`${colors[c]} transition-all duration-500`} style={{ width: `${pct}%` }} title={`${CONTEXT_LABELS[c].label}: ${pct.toFixed(0)}%`} />;
          })}
        </div>
        <div className="flex justify-between text-[8px] text-muted-foreground">
          {(["home", "work", "transit", "outdoor"] as BehavioralContext[]).map(c => (
            <span key={c}>{CONTEXT_LABELS[c].icon} {((contextDist[c] / totalCtx) * 100).toFixed(0)}%</span>
          ))}
        </div>
      </div>

      {/* Latest Rapport */}
      {latestRapport && (
        <div className="border border-primary/10 rounded-xl p-3 bg-primary/3 space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span className="text-[10px] font-medium text-primary">Psychiater-Rapport</span>
            </div>
            <span className={`text-[9px] font-medium ${TREND_LABELS[latestRapport.moodTrend]?.color || "text-muted-foreground"}`}>
              {TREND_LABELS[latestRapport.moodTrend]?.label || "—"}
            </span>
          </div>
          <p className="text-[9px] text-muted-foreground leading-relaxed">{latestRapport.summary}</p>
          {latestRapport.stressIndicators.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {latestRapport.stressIndicators.map((s, i) => (
                <span key={i} className="text-[8px] px-1.5 py-0.5 rounded-full bg-destructive/10 text-destructive border border-destructive/20">
                  ⚠ {s}
                </span>
              ))}
            </div>
          )}
          {latestRapport.recommendations.length > 0 && (
            <div className="text-[8px] text-muted-foreground space-y-0.5">
              {latestRapport.recommendations.map((r, i) => (
                <div key={i} className="flex items-start gap-1">
                  <span className="text-primary">→</span>
                  <span>{r}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Rapport History Toggle */}
      {rapports.length > 0 && (
        <div>
          <button
            onClick={() => setShowRapports(!showRapports)}
            className="text-[9px] text-primary/60 hover:text-primary transition-colors flex items-center gap-1"
          >
            <Activity className="h-3 w-3" />
            {showRapports ? "Rapport-History verbergen" : `${rapports.length} Rapports anzeigen`}
          </button>
          {showRapports && (
            <div className="mt-2 space-y-2 max-h-48 overflow-y-auto">
              {rapports.map(r => (
                <div key={r.id} className="border border-border/50 rounded-lg p-2 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[8px] text-muted-foreground">{new Date(r.generatedAt).toLocaleDateString("de-CH")}</span>
                    <span className={`text-[8px] font-medium ${TREND_LABELS[r.moodTrend]?.color}`}>
                      {TREND_LABELS[r.moodTrend]?.label}
                    </span>
                  </div>
                  <p className="text-[8px] text-muted-foreground">{r.summary}</p>
                  <div className="flex gap-2 text-[7px] text-muted-foreground">
                    <span>Fusion: {(r.trackFusionScore * 100).toFixed(0)}%</span>
                    <span>Drift: {(r.moodDrift * 100).toFixed(1)}%</span>
                    <span>Stabilität: {(r.contextStability * 100).toFixed(0)}%</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer Stats */}
      <div className="grid grid-cols-3 gap-2 pt-1">
        {[
          { label: "Mood Drift", value: `${(Math.abs((moodVector[0] || 0) - (moodBaseline[0] || 0)) * 100).toFixed(1)}%`, icon: <TrendingUp className="h-3 w-3" /> },
          { label: "Kontext", value: ctx.label, icon: <MapPin className="h-3 w-3" /> },
          { label: "Rapports/W", value: `${rapports.filter(r => Date.now() - r.generatedAt < 7 * 86400000).length}/3`, icon: <Brain className="h-3 w-3" /> },
        ].map((s, i) => (
          <div key={i} className="text-center">
            <div className="flex justify-center text-primary/50 mb-0.5">{s.icon}</div>
            <div className="text-[10px] font-mono font-semibold text-foreground">{s.value}</div>
            <div className="text-[7px] text-muted-foreground tracking-wider uppercase">{s.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Track 6 UI — Community Guardian: "Hüter der Allgemeinheit"
 * Visualizes population comparison, cultural clustering, and uniqueness analysis.
 */
import { useState, useEffect, useCallback } from "react";
import {
  loadGuardian,
  analyzeIndividuality,
  getGuardianSummary,
  type CommunityGuardianState,
} from "@/lib/community-guardian";

interface Props {
  identityHash: string;
  currentVector: number[];
}

export default function CommunityGuardian({ identityHash, currentVector }: Props) {
  const [state, setState] = useState<CommunityGuardianState>(loadGuardian);
  const [expanded, setExpanded] = useState(false);

  const runAnalysis = useCallback(() => {
    if (!identityHash || currentVector.length === 0) return;
    const s = loadGuardian();
    analyzeIndividuality(currentVector, identityHash, s);
    setState({ ...s });
  }, [identityHash, currentVector]);

  // Auto-analyze on mount and every 60s
  useEffect(() => {
    if (currentVector.length > 0) runAnalysis();
    const iv = setInterval(runAnalysis, 60000);
    return () => clearInterval(iv);
  }, [runAnalysis]);

  const summary = getGuardianSummary(state);
  const uniquePct = (summary.uniquenessScore * 100).toFixed(1);
  const intraPct = (summary.intraClusterUniqueness * 100).toFixed(1);

  return (
    <div className="bank-card overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 text-left"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">🛡️</span>
            <div>
              <div className="text-[11px] font-semibold tracking-wide uppercase text-primary/80">
                Track 6 — Community Guardian
              </div>
              <div className="text-[9px] text-muted-foreground">
                Hüter der Allgemeinheit · Population Analysis
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="font-mono text-sm font-bold text-accent">
                {uniquePct}%
              </div>
              <div className="text-[8px] text-muted-foreground">Uniqueness</div>
            </div>
            <span className="text-muted-foreground text-xs">{expanded ? "▲" : "▼"}</span>
          </div>
        </div>

        {/* Mini uniqueness bar */}
        <div className="mt-3 h-1.5 bg-border/30 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${summary.uniquenessScore * 100}%`,
              background: `linear-gradient(90deg, hsl(var(--primary)), hsl(var(--accent)))`,
            }}
          />
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-border/30 pt-3">
          {/* Population comparison */}
          <div className="grid grid-cols-3 gap-2">
            <StatBox label="Population" value={`${summary.populationSize}`} sub="samples" />
            <StatBox label="Clusters" value={`${summary.clusterCount}`} sub="cultural" />
            <StatBox label="Generation" value={`${summary.generation}`} sub="analyses" />
          </div>

          {/* Archetype & Cluster */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 rounded-xl bg-secondary/30 border border-border/30">
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mb-1">
                Anthropological Type
              </div>
              <div className="font-mono text-xs font-semibold text-accent">
                {summary.archetype}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-secondary/30 border border-border/30">
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mb-1">
                Cultural Cluster
              </div>
              <div className="font-mono text-xs font-semibold text-primary">
                {summary.culturalCluster}
              </div>
            </div>
          </div>

          {/* Uniqueness details */}
          <div className="p-2.5 rounded-xl bg-secondary/30 border border-border/30">
            <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mb-2">
              Individuality Analysis
            </div>
            <div className="space-y-1.5">
              <MetricBar label="Global Uniqueness" value={summary.uniquenessScore} color="accent" />
              <MetricBar label="Intra-Cluster" value={summary.intraClusterUniqueness} color="primary" />
              <div className="flex justify-between text-[9px] text-muted-foreground mt-1.5">
                <span>🔑 {summary.uniqueTraits} unique traits</span>
                <span>🌍 {summary.universalTraits} universal (filtered)</span>
              </div>
            </div>
          </div>

          {/* Track weight adjustments */}
          {summary.trackAdjustments && (
            <div className="p-2.5 rounded-xl bg-secondary/30 border border-border/30">
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mb-2">
                Track Weight Adjustments → EDNA Feedback
              </div>
              <div className="grid grid-cols-5 gap-1">
                {(["edna", "chladni", "ePsychogram", "waldo", "temporal"] as const).map(track => {
                  const val = summary.trackAdjustments![track];
                  const isBoost = val > 1;
                  return (
                    <div key={track} className="text-center">
                      <div className={`font-mono text-[10px] font-bold ${isBoost ? "text-accent" : "text-muted-foreground"}`}>
                        {val > 1 ? "↑" : val < 1 ? "↓" : "="}{(val * 100).toFixed(0)}%
                      </div>
                      <div className="text-[7px] text-muted-foreground truncate">
                        {track === "ePsychogram" ? "ePsycho" : track}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Signature count */}
          <div className="flex items-center justify-between text-[9px] text-muted-foreground">
            <span>✦ {summary.signatureCount} gasless signatures</span>
            <span>Gen #{summary.generation}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function StatBox({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="p-2 rounded-xl bg-secondary/30 border border-border/30 text-center">
      <div className="font-mono text-sm font-bold text-foreground">{value}</div>
      <div className="text-[8px] text-muted-foreground">{label}</div>
      <div className="text-[7px] text-muted-foreground/60">{sub}</div>
    </div>
  );
}

function MetricBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[9px] mb-0.5">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-mono font-bold text-${color}`}>{(value * 100).toFixed(1)}%</span>
      </div>
      <div className="h-1 bg-border/30 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${value * 100}%`,
            background: `hsl(var(--${color}))`,
          }}
        />
      </div>
    </div>
  );
}

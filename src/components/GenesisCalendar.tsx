/**
 * Genesis Calendar — 3-Cycle countdown with heatmap, certificates, and open-time tracker.
 */
import { useMemo } from "react";
import type { GenesisProtocolState } from "@/lib/genesis-protocol";
import { PHASE_CONFIG, TOTAL_CYCLES, getPhaseProgress, getEstimatedGenesisDate, formatOpenTime, CERTIFICATE_LABELS, CERTIFICATE_COLORS } from "@/lib/genesis-protocol";

interface Props {
  protocol: GenesisProtocolState;
}

const CYCLE_PHASE_COLORS: Record<string, string> = {
  collection: "hsl(0, 70%, 55%)",
  recognition: "hsl(45, 90%, 55%)",
  deepening: "hsl(210, 70%, 65%)",
  stabilization: "hsl(270, 60%, 65%)",
  "cycle-complete": "hsl(142, 70%, 55%)",
};

const CYCLE_COLORS = ["hsl(210, 70%, 65%)", "hsl(270, 60%, 65%)", "hsl(142, 70%, 55%)"];

export default function GenesisCalendar({ protocol }: Props) {
  const progress = useMemo(() => getPhaseProgress(protocol), [protocol]);
  const estimatedDate = useMemo(() => getEstimatedGenesisDate(protocol), [protocol]);
  const { cycle, cyclePhase, cyclePhaseLabel, currentCycle, totalCycles, certificates, currentStandard } = progress;

  const phaseColor = CYCLE_PHASE_COLORS[cyclePhase] || "hsl(var(--muted-foreground))";

  const calendarWeeks = useMemo(() => {
    const weeks: { date: string; count: number; isToday: boolean; isPast: boolean }[][] = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const startDate = protocol.globalFirstVisit
      ? new Date(Math.min(protocol.globalFirstVisit, today.getTime() - 7 * 86400000))
      : new Date(today.getTime() - 7 * 86400000);
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(startDate.getDate() - ((startDate.getDay() + 6) % 7));
    const endDate = new Date(today.getTime() + 200 * 86400000);
    let current = new Date(startDate);
    while (current <= endDate) {
      const week: typeof weeks[0] = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().slice(0, 10);
        week.push({
          date: dateStr,
          count: protocol.visitCalendar[dateStr] || 0,
          isToday: dateStr === today.toISOString().slice(0, 10),
          isPast: current <= today,
        });
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [protocol]);

  return (
    <div className="rounded-xl border border-border bg-card/50 p-4 space-y-4">
      {/* Header with cycle indicator + current standard */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: phaseColor, boxShadow: `0 0 12px ${phaseColor}66` }} />
          <span className="font-mono text-[11px] font-bold tracking-[2px] uppercase" style={{ color: phaseColor }}>
            {currentStandard === "A+" ? "🏆 A+ GOLD — 100% ZENTRALBANK-SICHERHEIT" : progress.isGenesisReady ? "STANDARD A — ABSOLUTE IDENTITY" : `Cycle ${currentCycle}/${totalCycles} · ${cyclePhaseLabel}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {currentStandard && (
            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded" style={{
              backgroundColor: `${CERTIFICATE_COLORS[currentStandard]}22`,
              color: CERTIFICATE_COLORS[currentStandard],
              border: `1px solid ${CERTIFICATE_COLORS[currentStandard]}44`,
            }}>
              {currentStandard}
            </span>
          )}
          <span className="font-mono text-[10px] text-muted-foreground">
            {(cycle.confidence * 100).toFixed(2)}%
          </span>
        </div>
      </div>

      {/* Earned certificates */}
      {certificates.length > 0 && (
        <div className="flex gap-2">
          {certificates.map((cert) => (
            <div key={cert.standard} className="flex-1 p-2 rounded-lg text-center" style={{
              backgroundColor: `${CERTIFICATE_COLORS[cert.standard]}11`,
              border: `1px solid ${CERTIFICATE_COLORS[cert.standard]}33`,
            }}>
              <div className="font-mono text-[13px] font-bold" style={{ color: CERTIFICATE_COLORS[cert.standard] }}>
                {cert.standard}
              </div>
              <div className="font-mono text-[7px] text-muted-foreground mt-0.5">
                {CERTIFICATE_LABELS[cert.standard].split(" — ")[1]}
              </div>
              <div className="font-mono text-[7px] text-muted-foreground">
                {new Date(cert.awardedAt).toLocaleDateString("en")}
              </div>
            </div>
          ))}
          {/* Show remaining unearned certificates including A+ */}
          {(() => {
            const allStandards: ("C" | "B" | "A" | "A+")[] = ["C", "B", "A", "A+"];
            const earned = certificates.map(c => c.standard);
            const remaining = allStandards.filter(s => !earned.includes(s));
            return remaining.map(nextStd => (
              <div key={nextStd} className="flex-1 p-2 rounded-lg text-center opacity-20" style={{
                border: nextStd === "A+" ? "1px dashed hsl(48, 100%, 50%)" : "1px solid hsl(var(--muted))",
              }}>
                <div className="font-mono text-[13px] font-bold text-muted-foreground">{nextStd}</div>
                <div className="font-mono text-[7px] text-muted-foreground mt-0.5">
                  {CERTIFICATE_LABELS[nextStd].split(" — ")[1]}
                </div>
                <div className="font-mono text-[7px] text-muted-foreground">—</div>
              </div>
            ));
          })()}
        </div>
      )}

      {/* 3 Cycle progress bars */}
      <div className="space-y-1.5">
        {protocol.cycles.map((c, i) => {
          const isCurrent = i === protocol.currentCycle;
          const isDone = c.phase === "cycle-complete";
          const cycProgress = Math.min(1, c.totalVisits / 170);
          const color = isDone ? CYCLE_COLORS[2] : isCurrent ? CYCLE_COLORS[i] : "hsl(var(--muted))";
          const standards: ("C" | "B" | "A")[] = ["C", "B", "A"];

          return (
            <div key={i} className="flex items-center gap-2">
              <span className="font-mono text-[8px] text-muted-foreground w-8 shrink-0">
                {standards[i]}
              </span>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ backgroundColor: "hsl(var(--muted) / 0.3)" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${cycProgress * 100}%`,
                    backgroundColor: isDone ? CERTIFICATE_COLORS[standards[i]] : color,
                    opacity: isDone ? 0.8 : isCurrent ? 1 : 0.3,
                    boxShadow: isCurrent ? `0 0 6px ${color}66` : "none",
                  }}
                />
              </div>
              <span className="font-mono text-[8px] text-muted-foreground w-12 text-right shrink-0">
                {isDone ? "✓" : `${c.totalVisits}/170`}
              </span>
              {isDone && (
                <span className="font-mono text-[7px] shrink-0" style={{ color: CERTIFICATE_COLORS[standards[i]] }}>
                  {(c.confidence * 100).toFixed(1)}%
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Phase steps within current cycle */}
      <div className="flex gap-0.5">
        {(["collection", "recognition", "deepening", "stabilization", "cycle-complete"] as const).map((p, i) => {
          const phases = ["collection", "recognition", "deepening", "stabilization", "cycle-complete"];
          const currentIdx = phases.indexOf(cyclePhase);
          const isDone = i < currentIdx;
          const isCurr = i === currentIdx;
          const c = isDone ? CYCLE_PHASE_COLORS[p] : isCurr ? CYCLE_PHASE_COLORS[p] : "hsl(var(--muted))";
          return (
            <div key={p} className="flex-1 flex flex-col items-center gap-0.5">
              <div className="w-full h-1 rounded-full transition-all duration-700"
                style={{ backgroundColor: c, opacity: isDone ? 0.5 : isCurr ? 1 : 0.15 }} />
              <span className="text-[6px] font-mono tracking-wider uppercase text-muted-foreground truncate">
                {PHASE_CONFIG[p].label.slice(0, 6)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-5 gap-1.5">
        {[
          { label: "Visits", value: `${cycle.totalVisits}`, sub: "/170" },
          { label: "Days", value: `${cycle.uniqueDays.length}`, sub: "/170" },
          { label: "Match", value: `${(cycle.matchRate * 100).toFixed(0)}%`, sub: null },
          { label: "Total", value: `${progress.totalVisitsAll}`, sub: null },
          { label: "Open", value: formatOpenTime(progress.totalTimeOpenMs), sub: null },
        ].map((s, i) => (
          <div key={i} className="text-center">
            <div className="font-mono text-xs font-semibold text-foreground">
              {s.value}{s.sub && <span className="text-muted-foreground text-[8px]">{s.sub}</span>}
            </div>
            <div className="text-[7px] font-mono tracking-wider uppercase text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Cross-cycle match (shown after cycle 1 completes) */}
      {protocol.cycles[0].phase === "cycle-complete" && (
        <div className="p-2 rounded-lg border border-border/50">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[9px] tracking-wider uppercase text-muted-foreground">
              Cross-Cycle Match
            </span>
            <span className="font-mono text-[10px] font-bold" style={{
              color: protocol.crossCycleMatch >= 0.9999 ? "hsl(142, 70%, 55%)" :
                     protocol.crossCycleMatch >= 0.95 ? "hsl(45, 90%, 55%)" : "hsl(0, 70%, 55%)",
            }}>
              {(protocol.crossCycleMatch * 100).toFixed(4)}%
            </span>
          </div>
          <div className="flex gap-1 mt-1.5">
            {protocol.cycles.map((c, i) => {
              const standards: ("C" | "B" | "A")[] = ["C", "B", "A"];
              return (
                <div key={i} className="flex-1 h-1 rounded-full" style={{
                  backgroundColor: c.phase === "cycle-complete" ? CERTIFICATE_COLORS[standards[i]] : "hsl(var(--muted) / 0.2)",
                }} />
              );
            })}
          </div>
          <div className="font-mono text-[7px] text-muted-foreground mt-1 text-center">
            C → B → A · Each cycle = 1 Genesis Certificate
          </div>
        </div>
      )}

      {/* Heatmap */}
      <div className="space-y-1">
        <div className="text-[9px] font-mono tracking-wider uppercase text-muted-foreground">Visit Calendar</div>
        <div className="flex gap-[2px]">
          <div className="flex flex-col gap-[2px] mr-1">
            {["Mo", "", "We", "", "Fr", "", "Su"].map((d, i) => (
              <div key={i} className="text-[6px] font-mono text-muted-foreground h-[8px] flex items-center">{d}</div>
            ))}
          </div>
          <div className="flex gap-[2px] overflow-x-auto pb-1 scrollbar-hide">
            {calendarWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[2px]">
                {week.map((day, di) => {
                  const intensity = day.count === 0 ? 0 : Math.min(1, day.count / 3);
                  return (
                    <div key={di} className="w-[8px] h-[8px] rounded-[2px] transition-all duration-300"
                      title={`${day.date}: ${day.count} visits`}
                      style={{
                        backgroundColor: day.isToday ? phaseColor
                          : day.count > 0 ? `hsla(210, 70%, 65%, ${0.2 + intensity * 0.8})`
                          : day.isPast ? "hsl(var(--muted) / 0.3)" : "hsl(var(--muted) / 0.1)",
                        boxShadow: day.isToday ? `0 0 4px ${phaseColor}66` : "none",
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between mt-1">
          <div className="flex items-center gap-1">
            <span className="text-[7px] font-mono text-muted-foreground">Less</span>
            {[0.1, 0.3, 0.5, 0.8, 1].map((v, i) => (
              <div key={i} className="w-[8px] h-[8px] rounded-[2px]"
                style={{ backgroundColor: `hsla(210, 70%, 65%, ${0.2 + v * 0.8})` }} />
            ))}
            <span className="text-[7px] font-mono text-muted-foreground">More</span>
          </div>
          {estimatedDate && !progress.isGenesisReady && (
            <span className="text-[8px] font-mono text-accent">
              ≈ Next Certificate: {estimatedDate.toLocaleDateString("en")}
            </span>
          )}
        </div>
      </div>

      {/* Genesis ready banner */}
      {progress.isGenesisReady && (
        <div className="p-3 rounded-lg text-center animate-pulse"
          style={{ backgroundColor: "hsl(142, 70%, 55%, 0.1)", border: "1px solid hsl(142, 70%, 55%, 0.3)" }}>
          <div className="font-mono text-[11px] font-bold tracking-[3px] uppercase" style={{ color: "hsl(142, 70%, 55%)" }}>
            ✦ STANDARD A — ABSOLUTE IDENTITY ✦
          </div>
          <div className="font-mono text-[9px] text-muted-foreground mt-1">
            3 Certificates · {progress.totalVisitsAll} Visits · {(protocol.crossCycleMatch * 100).toFixed(4)}% Cross-Match
          </div>
        </div>
      )}

      {/* Countdown info */}
      {!progress.isGenesisReady && (
        <div className="text-[9px] font-mono text-muted-foreground text-center leading-relaxed">
          Cycle {currentCycle}/{totalCycles} → Standard {["C", "B", "A"][currentCycle - 1]} · ~{progress.estimatedDaysRemaining} days remaining
        </div>
      )}
    </div>
  );
}

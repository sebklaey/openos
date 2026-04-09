/**
 * Genesis Calendar — Live visual progress toward Genesis moment.
 * Shows daily visits as a heatmap calendar + phase timeline + estimated date.
 */
import { useMemo } from "react";
import type { GenesisProtocolState } from "@/lib/genesis-protocol";
import { PHASE_CONFIG, getPhaseProgress, getEstimatedGenesisDate } from "@/lib/genesis-protocol";

interface Props {
  protocol: GenesisProtocolState;
}

const PHASE_COLORS: Record<string, string> = {
  collection: "hsl(0, 70%, 55%)",
  recognition: "hsl(45, 90%, 55%)",
  deepening: "hsl(210, 70%, 65%)",
  stabilization: "hsl(270, 60%, 65%)",
  "genesis-ready": "hsl(142, 70%, 55%)",
};

export default function GenesisCalendar({ protocol }: Props) {
  const progress = useMemo(() => getPhaseProgress(protocol), [protocol]);
  const estimatedDate = useMemo(() => getEstimatedGenesisDate(protocol), [protocol]);

  // Build 6-month calendar grid (today → ~180 days)
  const calendarWeeks = useMemo(() => {
    const weeks: { date: string; count: number; isToday: boolean; isPast: boolean; day: number; month: number }[][] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Start from first visit or today - 7 days
    const startDate = protocol.firstVisit 
      ? new Date(Math.min(protocol.firstVisit, today.getTime() - 7 * 86400000))
      : new Date(today.getTime() - 7 * 86400000);
    startDate.setHours(0, 0, 0, 0);
    
    // Align to Monday
    const dayOfWeek = startDate.getDay();
    startDate.setDate(startDate.getDate() - ((dayOfWeek + 6) % 7));
    
    // Generate 26 weeks (~6 months)
    const endDate = new Date(today.getTime() + 200 * 86400000);
    
    let current = new Date(startDate);
    while (current <= endDate) {
      const week: typeof weeks[0] = [];
      for (let d = 0; d < 7; d++) {
        const dateStr = current.toISOString().slice(0, 10);
        const todayStr = today.toISOString().slice(0, 10);
        week.push({
          date: dateStr,
          count: protocol.visitCalendar[dateStr] || 0,
          isToday: dateStr === todayStr,
          isPast: current <= today,
          day: current.getDate(),
          month: current.getMonth(),
        });
        current.setDate(current.getDate() + 1);
      }
      weeks.push(week);
    }
    return weeks;
  }, [protocol]);

  // Month labels
  const monthLabels = useMemo(() => {
    const labels: { month: string; weekIndex: number }[] = [];
    let lastMonth = -1;
    calendarWeeks.forEach((week, i) => {
      const m = week[0].month;
      if (m !== lastMonth) {
        labels.push({ month: new Date(2026, m).toLocaleString("de", { month: "short" }), weekIndex: i });
        lastMonth = m;
      }
    });
    return labels;
  }, [calendarWeeks]);

  const phaseColor = PHASE_COLORS[progress.phase] || "hsl(var(--muted-foreground))";
  const phases = ["collection", "recognition", "deepening", "stabilization", "genesis-ready"] as const;

  return (
    <div className="rounded-xl border border-border bg-card/50 p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: phaseColor, boxShadow: `0 0 12px ${phaseColor}66` }}
          />
          <span className="font-mono text-[11px] font-bold tracking-[2px] uppercase" style={{ color: phaseColor }}>
            {progress.phaseLabel}
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">
          {(progress.confidence * 100).toFixed(2)}% Sicherheit
        </span>
      </div>

      {/* Phase timeline */}
      <div className="flex gap-1">
        {phases.map((p, i) => {
          const isCurrent = p === progress.phase;
          const isDone = i < progress.phaseIndex;
          const color = isDone ? PHASE_COLORS[p] : isCurrent ? PHASE_COLORS[p] : "hsl(var(--muted))";
          return (
            <div key={p} className="flex-1 flex flex-col items-center gap-1">
              <div
                className="w-full h-1.5 rounded-full transition-all duration-700"
                style={{
                  backgroundColor: color,
                  opacity: isDone ? 0.6 : isCurrent ? 1 : 0.2,
                  boxShadow: isCurrent ? `0 0 8px ${color}66` : "none",
                }}
              />
              <span className="text-[7px] font-mono tracking-wider uppercase text-muted-foreground">
                {PHASE_CONFIG[p].label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: "Besuche", value: progress.visits, target: 170 },
          { label: "Tage", value: progress.days, target: 170 },
          { label: "Match", value: `${(progress.matchRate * 100).toFixed(1)}%`, target: null },
          { label: "Drift", value: protocol.driftHistory.length > 0 
            ? `${(protocol.driftHistory[protocol.driftHistory.length - 1] * 100).toFixed(2)}%` 
            : "—", target: null },
        ].map((s, i) => (
          <div key={i} className="text-center">
            <div className="font-mono text-sm font-semibold text-foreground">
              {s.value}{s.target ? <span className="text-muted-foreground text-[9px]">/{s.target}</span> : null}
            </div>
            <div className="text-[8px] font-mono tracking-wider uppercase text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Heatmap calendar */}
      <div className="space-y-1">
        <div className="text-[9px] font-mono tracking-wider uppercase text-muted-foreground mb-1.5">
          Besuchskalender
        </div>
        
        {/* Month labels */}
        <div className="flex gap-[2px] mb-0.5 ml-5">
          {monthLabels.map((ml, i) => (
            <div
              key={i}
              className="text-[7px] font-mono text-muted-foreground"
              style={{ position: "relative", left: `${ml.weekIndex * 7}px` }}
            >
              {i === 0 || ml.weekIndex > (monthLabels[i - 1]?.weekIndex ?? -10) + 3 ? ml.month : ""}
            </div>
          ))}
        </div>

        {/* Day labels + grid */}
        <div className="flex gap-[2px]">
          <div className="flex flex-col gap-[2px] mr-1">
            {["Mo", "", "Mi", "", "Fr", "", "So"].map((d, i) => (
              <div key={i} className="text-[6px] font-mono text-muted-foreground h-[8px] flex items-center">
                {d}
              </div>
            ))}
          </div>
          
          <div className="flex gap-[2px] overflow-x-auto pb-1 scrollbar-hide">
            {calendarWeeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[2px]">
                {week.map((day, di) => {
                  const intensity = day.count === 0 ? 0 : Math.min(1, day.count / 3);
                  const isEstimatedGenesis = estimatedDate && day.date === estimatedDate.toISOString().slice(0, 10);
                  
                  return (
                    <div
                      key={di}
                      className="w-[8px] h-[8px] rounded-[2px] transition-all duration-300"
                      title={`${day.date}: ${day.count} Besuche`}
                      style={{
                        backgroundColor: day.isToday
                          ? phaseColor
                          : isEstimatedGenesis
                            ? "hsl(142, 70%, 55%)"
                            : day.count > 0
                              ? `hsla(210, 70%, 65%, ${0.2 + intensity * 0.8})`
                              : day.isPast
                                ? "hsl(var(--muted) / 0.3)"
                                : "hsl(var(--muted) / 0.1)",
                        boxShadow: day.isToday ? `0 0 4px ${phaseColor}66` : 
                                   isEstimatedGenesis ? "0 0 4px hsl(142, 70%, 55%, 0.5)" : "none",
                        border: isEstimatedGenesis ? "1px solid hsl(142, 70%, 55%)" : "none",
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center justify-between mt-1">
          <div className="flex items-center gap-1">
            <span className="text-[7px] font-mono text-muted-foreground">Weniger</span>
            {[0.1, 0.3, 0.5, 0.8, 1].map((v, i) => (
              <div
                key={i}
                className="w-[8px] h-[8px] rounded-[2px]"
                style={{ backgroundColor: `hsla(210, 70%, 65%, ${0.2 + v * 0.8})` }}
              />
            ))}
            <span className="text-[7px] font-mono text-muted-foreground">Mehr</span>
          </div>
          {estimatedDate && progress.phase !== "genesis-ready" && (
            <span className="text-[8px] font-mono text-accent">
              ≈ Genesis: {estimatedDate.toLocaleDateString("de")}
            </span>
          )}
        </div>
      </div>

      {/* Genesis ready banner */}
      {progress.isGenesisReady && (
        <div
          className="mt-2 p-3 rounded-lg text-center animate-pulse"
          style={{ 
            backgroundColor: "hsl(142, 70%, 55%, 0.1)",
            border: "1px solid hsl(142, 70%, 55%, 0.3)",
          }}
        >
          <div className="font-mono text-[11px] font-bold tracking-[3px] uppercase" style={{ color: "hsl(142, 70%, 55%)" }}>
            ✦ GENESIS BEREIT ✦
          </div>
          <div className="font-mono text-[9px] text-muted-foreground mt-1">
            {progress.visits} Besuche · {progress.days} Tage · {(progress.confidence * 100).toFixed(2)}% Sicherheit
          </div>
        </div>
      )}

      {/* Info text */}
      {!progress.isGenesisReady && (
        <div className="text-[9px] font-mono text-muted-foreground text-center leading-relaxed">
          {progress.daysRemaining > 0 
            ? `Noch ${progress.visitsRemaining} Besuche über ${progress.daysRemaining} Tage · App offen lassen genügt`
            : "Sammle weiter Daten für höchste Sicherheit…"
          }
        </div>
      )}
    </div>
  );
}

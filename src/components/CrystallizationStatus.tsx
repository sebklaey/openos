import { type Phase, type Requirements, MIN_TIME_SEC, MIN_EVENTS, MIN_ACTIVE_SIGNALS, MIN_CORE_SIGNALS, MIN_MEAN_CONFIDENCE, STABILITY_SNAPSHOTS, STABILITY_THRESHOLD } from "@/lib/identity";

interface Props {
  phase: Phase;
  requirements: Requirements;
  stability: number;
}

const PHASE_COLORS: Record<Phase, string> = {
  collecting: "hsl(0, 70%, 55%)",
  forming: "hsl(45, 90%, 55%)",
  stabilizing: "hsl(210, 70%, 65%)",
  crystallized: "hsl(142, 70%, 55%)",
};

export default function CrystallizationStatus({ phase, requirements, stability }: Props) {
  const color = PHASE_COLORS[phase];

  const checks = [
    { label: `Zeit ≥ ${MIN_TIME_SEC}s`, met: requirements.time, value: `${requirements.timeSec}s` },
    { label: `Events ≥ ${MIN_EVENTS}`, met: requirements.events, value: requirements.eventCount },
    { label: `Aktive Signale ≥ ${MIN_ACTIVE_SIGNALS}`, met: requirements.activeSignals, value: requirements.activeCount },
    { label: `Core Signale ≥ ${MIN_CORE_SIGNALS}`, met: requirements.coreSignals, value: requirements.coreCount },
    { label: `Ø Konfidenz ≥ ${Math.round(MIN_MEAN_CONFIDENCE * 100)}%`, met: requirements.meanConf, value: `${requirements.meanConfValue}%` },
    { label: `Stabilität (${STABILITY_SNAPSHOTS}× ≥ ${Math.round(STABILITY_THRESHOLD * 100)}%)`, met: requirements.stable, value: `${requirements.stableCount}/${STABILITY_SNAPSHOTS}` },
  ];

  return (
    <div className="rounded-xl border border-border bg-card/50 p-4 mb-3">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: color, boxShadow: `0 0 10px ${color}66`, animation: phase !== "crystallized" ? "pulse 1.5s ease infinite" : "none" }}
          />
          <span className="font-mono text-[10px] font-bold tracking-[3px] uppercase" style={{ color }}>
            {phase === "collecting" ? "SAMMELN" : phase === "forming" ? "FORMEN" : phase === "stabilizing" ? "STABILISIEREN" : "KRISTALLISIERT"}
          </span>
        </div>
        <span className="font-mono text-[9px] text-muted-foreground">
          {checks.filter(c => c.met).length}/{checks.length}
        </span>
      </div>

      <div className="space-y-1">
        {checks.map((ch, i) => (
          <div key={i} className="flex items-center justify-between font-mono text-[10px] transition-colors duration-500" style={{ color: ch.met ? "hsl(142, 70%, 55%)" : "hsl(var(--muted-foreground))" }}>
            <span className="flex items-center gap-1.5">
              <span className="w-3.5 text-center text-[11px]">{ch.met ? "✓" : "○"}</span>
              {ch.label}
            </span>
            <span className="font-mono" style={{ color: ch.met ? "hsl(142, 70%, 55%)" : "hsl(220, 10%, 50%)" }}>
              {ch.value}
            </span>
          </div>
        ))}
      </div>

      {phase === "stabilizing" && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="font-mono text-[9px] tracking-widest mb-1.5" style={{ color: "hsl(210, 70%, 65%)" }}>
            PATTERN KONVERGENZ
          </div>
          <div className="flex gap-1">
            {Array.from({ length: STABILITY_SNAPSHOTS }).map((_, i) => (
              <div
                key={i}
                className="flex-1 h-1 rounded-full transition-colors duration-500"
                style={{ backgroundColor: i < stability ? `hsla(210, 70%, 65%, ${0.5 + i * 0.06})` : "hsl(var(--muted))" }}
              />
            ))}
          </div>
          <div className="font-mono text-[9px] text-muted-foreground mt-1.5 text-center">
            {stability < STABILITY_SNAPSHOTS
              ? `Muster muss noch ${STABILITY_SNAPSHOTS - stability} Snapshots stabil bleiben…`
              : "Pattern gesperrt — bereit zur Kristallisation"}
          </div>
        </div>
      )}
    </div>
  );
}

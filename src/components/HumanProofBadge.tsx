interface Props {
  proof: EDNAResult | null;
  getClassColor: (c: string) => string;
  compact?: boolean;
}

export default function HumanProofBadge({ proof, getClassColor, compact }: Props) {
  if (!proof) {
    return (
      <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <div className="h-2 w-2 rounded-full bg-muted-foreground animate-pulse-glow" />
        <span>initializing…</span>
      </div>
    );
  }

  const pct = Math.round(proof.confidence * 100);
  const color = getClassColor(proof.classification);
  const label = proof.classification.replace(/_/g, " ");

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 font-mono text-xs">
        <div className="h-2 w-2 rounded-full" style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />
        <span style={{ color }}>{pct}%</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 rounded-md border border-border bg-secondary/50 px-3 py-2">
      <div className="relative h-10 w-10">
        <svg viewBox="0 0 36 36" className="h-10 w-10 -rotate-90">
          <circle cx="18" cy="18" r="15" fill="none" stroke="hsl(var(--muted))" strokeWidth="2" />
          <circle
            cx="18" cy="18" r="15" fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 15}`}
            strokeDashoffset={`${2 * Math.PI * 15 * (1 - proof.confidence)}`}
            style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: "stroke-dashoffset 0.5s" }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center font-mono text-xs font-bold" style={{ color }}>
          {pct}
        </span>
      </div>
      <div>
        <div className="font-mono text-xs font-semibold uppercase tracking-wider" style={{ color }}>{label}</div>
        <div className="font-mono text-[10px] text-muted-foreground">
          {proof.signalCount || 0} signals · {proof.events} events
        </div>
      </div>
    </div>
  );
}

/**
 * SessionMining — Live session token counter and interaction indicator.
 */

interface Props {
  tokens: number;
  isInteracting: boolean;
  sessionActive: boolean;
}

export default function SessionMining({ tokens, isInteracting, sessionActive }: Props) {
  if (!sessionActive) return null;

  return (
    <div className="rounded-xl border p-4"
      style={{
        borderColor: isInteracting ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--border))",
        background: isInteracting
          ? "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), transparent)"
          : "hsl(var(--card))",
        transition: "all 0.5s",
      }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: isInteracting ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
              boxShadow: isInteracting ? "0 0 8px hsl(var(--bloom-cyan))" : "none",
              animation: isInteracting ? "pulse 1s ease infinite" : "none",
            }}
          />
          <span className="font-mono text-[10px] tracking-[3px] uppercase"
            style={{ color: isInteracting ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))" }}
          >
            {isInteracting ? "MINING ACTIVE" : "MINING PAUSED"}
          </span>
        </div>
        <span className="font-mono text-[9px] tracking-wider text-muted-foreground">
          SESSION
        </span>
      </div>

      <div className="flex items-baseline gap-2">
        <span className="font-mono text-2xl font-bold"
          style={{ color: "hsl(var(--bloom-cyan))" }}
        >
          {tokens.toFixed(4)}
        </span>
        <span className="font-mono text-[10px] text-muted-foreground">E-ME</span>
      </div>

      <p className="font-mono text-[9px] text-muted-foreground mt-2 leading-relaxed">
        Tokens accumulate through interaction. Idle &gt;10s pauses mining.
        {!isInteracting && " Move, scroll, or type to resume."}
      </p>
    </div>
  );
}

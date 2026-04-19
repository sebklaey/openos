import { useState, useRef, useCallback, useEffect } from "react";
import { isGenesisAllowed, getDeviceGenesisLock } from "@/lib/hardware-dna";
import { shortHash } from "@/lib/blockchain";

interface Props {
  onGenesis: () => void;
  phase: string;
  error: string | null;
}

export default function GenesisButton({ onGenesis, phase, error }: Props) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTime = useRef(0);
  const genesisAllowed = isGenesisAllowed();
  const genesisLock = getDeviceGenesisLock();

  const startHold = useCallback((e?: React.SyntheticEvent) => {
    if (e) e.preventDefault();
    if (phase === "genesis-pending" || phase === "genesis-verified" || phase === "anchoring" || !genesisAllowed) return;
    if (holdTimer.current) clearInterval(holdTimer.current);
    setHolding(true);
    startTime.current = Date.now();
    
    holdTimer.current = setInterval(() => {
      const elapsed = Date.now() - startTime.current;
      const pct = Math.min(elapsed / 3000, 1);
      setProgress(pct);
      
      if (pct >= 1) {
        if (holdTimer.current) {
          clearInterval(holdTimer.current);
          holdTimer.current = null;
        }
        setHolding(false);
        setProgress(0);
        try { onGenesis(); } catch (err) { console.error("[GenesisButton] onGenesis error:", err); }
      }
    }, 50);
  }, [onGenesis, phase, genesisAllowed]);

  const endHold = useCallback(() => {
    if (holdTimer.current) clearInterval(holdTimer.current);
    setHolding(false);
    setProgress(0);
  }, []);

  useEffect(() => {
    return () => {
      if (holdTimer.current) clearInterval(holdTimer.current);
    };
  }, []);

  const isPending = phase === "genesis-pending" || phase === "genesis-verified" || phase === "anchoring";
  const isLocked = !genesisAllowed;
  const statusText = isLocked
    ? `Device locked · ${shortHash(genesisLock?.humanId || "")}`
    : phase === "genesis-pending" 
      ? "Scanning Life..." 
      : phase === "genesis-verified" 
        ? "Human Verified ✦" 
        : phase === "anchoring" 
          ? "Anchoring on Chain..."
          : holding 
            ? "Hold... Detecting Humanity"
            : "Touch to Prove Humanity";

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Genesis Button */}
      <button
        onPointerDown={startHold}
        onPointerUp={endHold}
        onPointerLeave={endHold}
        onPointerCancel={endHold}
        disabled={isPending || isLocked}
        className={`relative w-44 h-44 rounded-full border-2 flex items-center justify-center cursor-pointer select-none transition-all duration-500 group touch-none ${isLocked ? "opacity-40 cursor-not-allowed" : ""}`}
        style={{
          borderColor: isPending
            ? "hsl(var(--bloom-cyan))"
            : holding
              ? "hsl(var(--bloom-pink))"
              : "hsl(var(--bloom-pink) / 0.4)",
          background: isPending
            ? "radial-gradient(circle, hsl(var(--bloom-cyan) / 0.15), transparent)"
            : holding
              ? "radial-gradient(circle, hsl(var(--bloom-pink) / 0.2), transparent)"
              : "radial-gradient(circle, hsl(var(--bloom-pink) / 0.05), transparent)",
          boxShadow: holding || isPending
            ? `0 0 60px hsl(var(--bloom-pink) / 0.3), 0 0 120px hsl(var(--bloom-cyan) / 0.15)`
            : "none",
          transform: holding ? "scale(0.96)" : "scale(1)",
        }}
      >
        {/* Progress ring */}
        <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none" viewBox="0 0 176 176">
          <circle
            cx="88" cy="88" r="84"
            fill="none"
            stroke="hsl(var(--bloom-pink) / 0.15)"
            strokeWidth="3"
          />
          <circle
            cx="88" cy="88" r="84"
            fill="none"
            stroke={isPending ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))"}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 84}`}
            strokeDashoffset={`${2 * Math.PI * 84 * (1 - progress)}`}
            className="transition-all duration-100"
            style={{
              filter: `drop-shadow(0 0 8px ${isPending ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))"})`,
            }}
          />
        </svg>
        
        {/* Center icon */}
        <div className="flex flex-col items-center gap-2 z-10">
          <span className="text-4xl" style={{
            filter: holding || isPending ? "drop-shadow(0 0 12px hsl(var(--bloom-pink)))" : "none",
          }}>
            {isPending ? "◉" : "◎"}
          </span>
          <span className="font-mono text-[9px] tracking-[3px] uppercase" style={{
            color: isPending ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
          }}>
            GENESIS
          </span>
        </div>
      </button>

      {/* Status */}
      <div className="text-center">
        <p className="font-mono text-xs tracking-wider" style={{
          color: isPending ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink) / 0.8)",
        }}>
          {statusText}
        </p>
        <p className="font-mono text-[9px] text-muted-foreground mt-1">
          {isLocked
            ? "One genesis moment per device · Identity already anchored"
            : "3-second hold · Hardware DNA · One genesis per device"}
        </p>
      </div>

      {error && (
        <div className="font-mono text-[10px] px-4 py-2 rounded-lg border text-center max-w-xs"
          style={{
            color: "hsl(var(--bloom-pink))",
            borderColor: "hsl(var(--bloom-pink) / 0.2)",
            background: "hsl(var(--bloom-pink) / 0.05)",
          }}
        >
          {error}
        </div>
      )}
    </div>
  );
}

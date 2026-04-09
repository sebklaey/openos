/**
 * VerificationChallenge — 24-round automatic background identity verification.
 * Runs fully automatically. 20 of 24 rounds must match to unlock Genesis.
 * Each round captures the user's behavioral fingerprint silently.
 */
import { useState, useRef, useEffect, useCallback } from "react";
import BilliardBall from "./BilliardBall";

interface Props {
  ednaInstance: EDNAInstance | null;
  onVerified: () => void;
  isRegisteredDevice?: boolean;
  displayId?: string;
  preCollectedSamples?: number[];
}

const TOTAL_ROUNDS = 24;
const REQUIRED_MATCHES = 20;
const ROUND_DURATION_MS = 4000; // 4s per round (shorter since automatic)
const MATCH_THRESHOLD = 0.85;

function sampleSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return (mA && mB) ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

type RoundStatus = "pending" | "active" | "match" | "no-match";

interface RoundResult {
  status: RoundStatus;
  samples: number[];
  similarity: number;
}

export default function VerificationChallenge({ ednaInstance, onVerified, isRegisteredDevice, displayId, preCollectedSamples }: Props) {
  const [rounds, setRounds] = useState<RoundResult[]>(
    Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending", samples: [], similarity: 0 }))
  );
  const [currentRound, setCurrentRound] = useState(0);
  const [roundProgress, setRoundProgress] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [verified, setVerified] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const autoStartedRef = useRef(false);

  const matchCount = rounds.filter(r => r.status === "match").length;
  const noMatchCount = rounds.filter(r => r.status === "no-match").length;
  const completedCount = matchCount + noMatchCount;

  // Auto-start verification immediately
  const startVerification = useCallback(() => {
    const initial = Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending" as RoundStatus, samples: [] as number[], similarity: 0 }));
    
    if (preCollectedSamples && preCollectedSamples.length > 0) {
      initial[0] = { status: "match", samples: preCollectedSamples, similarity: 1 };
      setRounds(initial);
      setCurrentRound(1);
    } else {
      setRounds(initial);
      setCurrentRound(0);
    }
    setIsRunning(true);
    setVerified(false);
    setFailed(false);
  }, [preCollectedSamples]);

  // Auto-start on mount
  useEffect(() => {
    if (!autoStartedRef.current && ednaInstance) {
      autoStartedRef.current = true;
      startVerification();
    }
  }, [ednaInstance, startVerification]);

  // Run a round
  useEffect(() => {
    if (!isRunning || currentRound >= TOTAL_ROUNDS || !ednaInstance) return;

    setRounds(prev => prev.map((r, i) => i === currentRound ? { ...r, status: "active" } : r));
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(1, elapsed / ROUND_DURATION_MS);
      setRoundProgress(pct);

      if (pct >= 1) {
        if (timerRef.current) clearInterval(timerRef.current);

        const proof = ednaInstance.getHumanProof();
        const samples = proof.samples || [];

        setRounds(prev => {
          const updated = [...prev];
          updated[currentRound] = { ...updated[currentRound], samples };

          if (currentRound === 0) {
            updated[0] = { ...updated[0], status: "match", similarity: 1 };
          } else {
            const prevSamples = updated.filter((r, i) => i < currentRound && r.samples.length > 0);
            let maxSim = 0;
            for (const prev of prevSamples) {
              const sim = sampleSimilarity(samples, prev.samples);
              if (sim > maxSim) maxSim = sim;
            }
            updated[currentRound] = {
              ...updated[currentRound],
              status: maxSim >= MATCH_THRESHOLD ? "match" : "no-match",
              similarity: maxSim,
            };
          }
          return updated;
        });

        setRoundProgress(0);
        setCurrentRound(prev => prev + 1);
      }
    }, 50);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRunning, currentRound, ednaInstance]);

  // Check completion
  useEffect(() => {
    if (!isRunning) return;
    if (matchCount >= REQUIRED_MATCHES) {
      setIsRunning(false);
      setVerified(true);
      setTimeout(onVerified, 1000);
    } else if (completedCount >= TOTAL_ROUNDS && matchCount < REQUIRED_MATCHES) {
      setIsRunning(false);
      setFailed(true);
    }
  }, [matchCount, completedCount, isRunning, onVerified]);

  const overallProgress = completedCount / TOTAL_ROUNDS;

  return (
    <div className="relative">
      <BilliardBall active={isRunning} />

      <div className="rounded-2xl border p-4 mb-4 relative z-40" style={{
        background: "hsl(var(--bloom-dark) / 0.95)",
        borderColor: verified ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--bloom-pink) / 0.15)",
        backdropFilter: "blur(20px)",
      }}>
        {/* Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{
              backgroundColor: verified ? "hsl(var(--bloom-cyan))" : isRunning ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
              boxShadow: isRunning ? "0 0 10px hsl(var(--bloom-pink) / 0.5)" : "none",
              animation: isRunning ? "pulse 1s ease infinite" : "none",
            }} />
            <span className="font-mono text-[9px] font-bold tracking-[2px] uppercase" style={{
              color: verified ? "hsl(var(--bloom-cyan))" : failed ? "hsl(var(--destructive))" : "hsl(var(--bloom-pink))",
            }}>
              {verified ? "VERIFIED" : failed ? "FAILED" : isRunning ? "SCANNING IDENTITY" : "IDENTITY PROOF"}
            </span>
          </div>
          <span className="font-mono text-[10px] font-semibold" style={{
            color: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
          }}>
            {matchCount}/{REQUIRED_MATCHES}
          </span>
        </div>

        {/* Overall progress bar */}
        <div className="mb-3">
          <div className="h-1.5 bg-muted/30 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${overallProgress * 100}%`,
                background: verified
                  ? "hsl(var(--bloom-cyan))"
                  : "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                boxShadow: "0 0 8px hsl(var(--bloom-pink) / 0.3)",
              }}
            />
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="font-mono text-[8px] text-muted-foreground">
              Round {Math.min(currentRound + 1, TOTAL_ROUNDS)}/{TOTAL_ROUNDS}
            </span>
            <span className="font-mono text-[8px] text-muted-foreground">
              {Math.round(overallProgress * 100)}%
            </span>
          </div>
        </div>

        {/* Compact round grid — 8 per row, 3 rows */}
        <div className="grid grid-cols-8 gap-1 mb-3">
          {rounds.map((round, i) => (
            <div
              key={i}
              className="aspect-square rounded flex items-center justify-center text-[8px] font-mono font-bold transition-all duration-300"
              style={{
                background: round.status === "match"
                  ? "hsl(var(--bloom-cyan) / 0.2)"
                  : round.status === "no-match"
                    ? "hsl(var(--destructive) / 0.2)"
                    : round.status === "active"
                      ? "hsl(var(--bloom-pink) / 0.2)"
                      : "hsl(var(--muted) / 0.2)",
                border: `1px solid ${
                  round.status === "match" ? "hsl(var(--bloom-cyan) / 0.4)"
                  : round.status === "no-match" ? "hsl(var(--destructive) / 0.3)"
                  : round.status === "active" ? "hsl(var(--bloom-pink) / 0.4)"
                  : "hsl(var(--border) / 0.3)"
                }`,
                color: round.status === "match" ? "hsl(var(--bloom-cyan))"
                  : round.status === "no-match" ? "hsl(var(--destructive))"
                  : round.status === "active" ? "hsl(var(--bloom-pink))"
                  : "hsl(var(--muted-foreground) / 0.4)",
                boxShadow: round.status === "active" ? "0 0 8px hsl(var(--bloom-pink) / 0.2)" : "none",
              }}
            >
              {round.status === "match" ? "✓" : round.status === "no-match" ? "✗" : round.status === "active" ? "◉" : "·"}
            </div>
          ))}
        </div>

        {/* Active round micro-progress */}
        {isRunning && (
          <div className="h-0.5 bg-muted/20 rounded-full overflow-hidden mb-2">
            <div
              className="h-full rounded-full transition-all duration-100"
              style={{
                width: `${roundProgress * 100}%`,
                background: "hsl(var(--bloom-pink))",
              }}
            />
          </div>
        )}

        {/* Status text */}
        {isRunning && (
          <p className="font-mono text-[9px] text-muted-foreground text-center animate-pulse">
            Analyzing behavioral pattern…
          </p>
        )}

        {/* Verified */}
        {verified && (
          <div className="text-center py-1 animate-fade-in">
            <p className="font-mono text-[10px] font-semibold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              ✦ Identity Pattern Confirmed — {matchCount}/{TOTAL_ROUNDS} rounds matched
            </p>
          </div>
        )}

        {/* Failed */}
        {failed && (
          <div className="text-center py-1">
            <p className="font-mono text-[10px] mb-2" style={{ color: "hsl(var(--destructive))" }}>
              Pattern inconsistent — {matchCount}/{REQUIRED_MATCHES} matched
            </p>
            <button
              onClick={() => { autoStartedRef.current = false; startVerification(); }}
              className="font-mono text-[9px] px-3 py-1.5 rounded-lg border border-border/50 text-muted-foreground hover:text-foreground transition-all"
            >
              ↻ Retry
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

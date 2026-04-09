/**
 * VerificationChallenge — 7-round identity verification.
 * Each round captures the user's bloom pattern fingerprint.
 * 5 of 7 rounds must produce matching patterns to unlock Genesis.
 */
import { useState, useRef, useEffect, useCallback } from "react";
import BilliardBall from "./BilliardBall";

interface Props {
  ednaInstance: EDNAInstance | null;
  onVerified: () => void;
  /** If true, this device is already registered — failure means "wrong person" */
  isRegisteredDevice?: boolean;
  displayId?: string;
  /** Pre-collected samples from before verification started — used as baseline */
  preCollectedSamples?: number[];
}

const TOTAL_ROUNDS = 7;
const REQUIRED_MATCHES = 5;
const ROUND_DURATION_MS = 8000; // 8s per round
const MATCH_THRESHOLD = 0.85; // EDNA compare threshold

// Compare two sample arrays using cosine similarity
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

  const matchCount = rounds.filter(r => r.status === "match").length;
  const noMatchCount = rounds.filter(r => r.status === "no-match").length;
  const completedCount = matchCount + noMatchCount;

  // Start verification — use pre-collected data as baseline if available
  const startVerification = useCallback(() => {
    const initial = Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending" as RoundStatus, samples: [] as number[], similarity: 0 }));
    
    // If we have pre-collected samples, use them as baseline (round 0 = instant match)
    if (preCollectedSamples && preCollectedSamples.length > 0) {
      initial[0] = { status: "match", samples: preCollectedSamples, similarity: 1 };
      setRounds(initial);
      setCurrentRound(1); // Skip to round 2 since baseline is already set
    } else {
      setRounds(initial);
      setCurrentRound(0);
    }
    setIsRunning(true);
    setVerified(false);
    setFailed(false);
  }, [preCollectedSamples]);

  // Run a round
  useEffect(() => {
    if (!isRunning || currentRound >= TOTAL_ROUNDS || !ednaInstance) return;

    // Mark current round active
    setRounds(prev => prev.map((r, i) => i === currentRound ? { ...r, status: "active" } : r));
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(1, elapsed / ROUND_DURATION_MS);
      setRoundProgress(pct);

      if (pct >= 1) {
        if (timerRef.current) clearInterval(timerRef.current);

        // Capture pattern
        const proof = ednaInstance.getHumanProof();
        const samples = proof.samples || [];

        setRounds(prev => {
          const updated = [...prev];
          updated[currentRound] = { ...updated[currentRound], samples };

          // Compare with all previous completed rounds
          if (currentRound === 0) {
            // First round is always the baseline — mark as match
            updated[0] = { ...updated[0], status: "match", similarity: 1 };
          } else {
            // Compare against all previous rounds that had samples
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
      setTimeout(onVerified, 1500);
    } else if (completedCount >= TOTAL_ROUNDS && matchCount < REQUIRED_MATCHES) {
      setIsRunning(false);
      setFailed(true);
    }
  }, [matchCount, completedCount, isRunning, onVerified]);

  return (
    <div className="relative">
      {/* Billiard Ball — active during verification rounds */}
      <BilliardBall active={isRunning} />

      <div className="rounded-2xl border p-5 mb-4 relative z-40" style={{
        background: "hsl(var(--bloom-dark) / 0.95)",
        borderColor: verified ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--bloom-pink) / 0.2)",
        backdropFilter: "blur(20px)",
      }}>
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full" style={{
              backgroundColor: verified ? "hsl(var(--bloom-cyan))" : isRunning ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
              boxShadow: isRunning ? "0 0 10px hsl(var(--bloom-pink) / 0.5)" : "none",
              animation: isRunning ? "pulse 1s ease infinite" : "none",
            }} />
            <span className="font-mono text-[10px] font-bold tracking-[3px] uppercase" style={{
              color: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
            }}>
              {verified ? "VERIFICATION COMPLETE" : failed ? "VERIFICATION FAILED" : isRunning ? "IDENTITY VERIFICATION" : "7-ROUND PROOF"}
            </span>
          </div>
          <span className="font-mono text-[10px] font-semibold" style={{
            color: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
          }}>
            {matchCount}/{REQUIRED_MATCHES} ✓
          </span>
        </div>

        {/* Description */}
        {!isRunning && !verified && !failed && (
          <p className="font-mono text-[11px] text-muted-foreground mb-4 leading-relaxed">
            {isRegisteredDevice
              ? <>This device is linked to <span style={{ color: "hsl(var(--bloom-cyan))" }}>{displayId}</span>. Verify your identity across {TOTAL_ROUNDS} rounds. {REQUIRED_MATCHES} of {TOTAL_ROUNDS} must match. Swipe the ball during each round.</>
              : <>Your behavioral pattern must be verified across {TOTAL_ROUNDS} rounds. {REQUIRED_MATCHES} of {TOTAL_ROUNDS} must match at 100%. Swipe the ball across the screen during each round.</>
            }
          </p>
        )}

        {isRunning && (
          <p className="font-mono text-[10px] mb-3 animate-pulse" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
            ⚡ Swipe the ball! Your movements create your identity pattern…
          </p>
        )}

        {/* 7 Round indicators */}
        <div className="grid grid-cols-7 gap-1.5 mb-4">
          {rounds.map((round, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <div
                className="w-full aspect-square rounded-lg flex items-center justify-center text-[11px] font-mono font-bold transition-all duration-500"
                style={{
                  background: round.status === "match"
                    ? "hsl(var(--bloom-cyan) / 0.15)"
                    : round.status === "no-match"
                      ? "hsl(var(--destructive) / 0.15)"
                      : round.status === "active"
                        ? "hsl(var(--bloom-pink) / 0.15)"
                        : "hsl(var(--muted) / 0.3)",
                  border: `1.5px solid ${
                    round.status === "match" ? "hsl(var(--bloom-cyan) / 0.4)"
                    : round.status === "no-match" ? "hsl(var(--destructive) / 0.4)"
                    : round.status === "active" ? "hsl(var(--bloom-pink) / 0.4)"
                    : "hsl(var(--border))"
                  }`,
                  color: round.status === "match" ? "hsl(var(--bloom-cyan))"
                    : round.status === "no-match" ? "hsl(var(--destructive))"
                    : round.status === "active" ? "hsl(var(--bloom-pink))"
                    : "hsl(var(--muted-foreground))",
                  boxShadow: round.status === "active" ? "0 0 15px hsl(var(--bloom-pink) / 0.2)" : "none",
                }}
              >
                {round.status === "match" ? "✓" : round.status === "no-match" ? "✗" : round.status === "active" ? "◉" : (i + 1)}
              </div>
              <span className="font-mono text-[7px] text-muted-foreground">R{i + 1}</span>
            </div>
          ))}
        </div>

        {/* Active round progress */}
        {isRunning && (
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="font-mono text-[9px] text-muted-foreground">
                Round {currentRound + 1} of {TOTAL_ROUNDS}
              </span>
              <span className="font-mono text-[9px]" style={{ color: "hsl(var(--bloom-pink))" }}>
                {Math.round(roundProgress * 100)}%
              </span>
            </div>
            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{
                  width: `${roundProgress * 100}%`,
                  background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  boxShadow: "0 0 10px hsl(var(--bloom-pink) / 0.4)",
                }}
              />
            </div>
          </div>
        )}

        {/* Match results detail */}
        {completedCount > 0 && (
          <div className="space-y-1 mb-3">
            {rounds.map((round, i) => {
              if (round.status === "pending" || round.status === "active") return null;
              return (
                <div key={i} className="flex items-center justify-between font-mono text-[10px]">
                  <span className="flex items-center gap-1.5" style={{
                    color: round.status === "match" ? "hsl(var(--bloom-cyan))" : "hsl(var(--destructive))",
                  }}>
                    <span>{round.status === "match" ? "✓" : "✗"}</span>
                    Round {i + 1}
                  </span>
                  <span className="text-muted-foreground">
                    {i === 0 ? "Baseline" : `${Math.round(round.similarity * 100)}% match`}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Verified state */}
        {verified && (
          <div className="text-center py-2 animate-fade-in">
            <div className="text-2xl mb-1">✦</div>
            <p className="font-mono text-xs font-semibold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Identity Pattern Confirmed
            </p>
            <p className="font-mono text-[9px] text-muted-foreground mt-1">
              {matchCount}/{TOTAL_ROUNDS} rounds matched · Genesis unlocked
            </p>
          </div>
        )}

        {/* Failed state */}
        {failed && (
          <div className="text-center py-2">
            {isRegisteredDevice ? (
              <>
                <div className="text-2xl mb-2">🔒</div>
                <p className="font-mono text-xs font-semibold mb-2" style={{ color: "hsl(var(--destructive))" }}>
                  Device Locked to Another Identity
                </p>
                <p className="font-mono text-[10px] text-muted-foreground mb-1 leading-relaxed">
                  This device is registered to <span style={{ color: "hsl(var(--bloom-cyan))" }}>{displayId}</span>.
                  Only that person can access this identity.
                </p>
                <p className="font-mono text-[9px] text-muted-foreground">
                  {matchCount}/{REQUIRED_MATCHES} rounds matched — pattern inconsistent.
                </p>
              </>
            ) : (
              <>
                <p className="font-mono text-xs mb-2" style={{ color: "hsl(var(--destructive))" }}>
                  Pattern inconsistent — only {matchCount}/{REQUIRED_MATCHES} rounds matched.
                </p>
                <p className="font-mono text-[9px] text-muted-foreground mb-3">
                  Your behavioral pattern wasn't consistent enough. Try again.
                </p>
              </>
            )}
          </div>
        )}

        {/* Start / Retry button */}
        {(!isRunning && !verified) && (
          <button
            onClick={startVerification}
            className="w-full py-3 rounded-xl font-mono text-xs font-semibold tracking-wider transition-all"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.7))",
              color: "hsl(var(--bloom-dark))",
              boxShadow: "0 0 20px hsl(var(--bloom-pink) / 0.2)",
            }}
          >
            {failed ? "↻ RETRY VERIFICATION" : "▶ START 7-ROUND VERIFICATION"}
          </button>
        )}
      </div>
    </div>
  );
}

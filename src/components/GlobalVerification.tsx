/**
 * GlobalVerification — runs 24-round identity verification silently
 * across ALL pages while the user browses. Shows a minimal floating indicator.
 */
import { createContext, useContext, useState, useRef, useEffect, useCallback, type ReactNode } from "react";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";

const TOTAL_ROUNDS = 24;
const REQUIRED_MATCHES = 20;
const ROUND_DURATION_MS = 4000;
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

interface VerificationState {
  matchCount: number;
  completedCount: number;
  totalRounds: number;
  requiredMatches: number;
  verified: boolean;
  failed: boolean;
  isRunning: boolean;
  isRecognized: boolean;
  displayId: string | null;
  chain: ReturnType<typeof useBlockchainIdentity>;
  edna: ReturnType<typeof useEdna>;
}

const VerificationContext = createContext<VerificationState | null>(null);

export function useGlobalVerification() {
  return useContext(VerificationContext);
}

export function GlobalVerificationProvider({ children }: { children: ReactNode }) {
  const edna = useEdna();
  const chain = useBlockchainIdentity();
  const { ednaInstance, proof } = edna;

  const [rounds, setRounds] = useState<{ status: RoundStatus; samples: number[]; similarity: number }[]>(
    Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending" as RoundStatus, samples: [] as number[], similarity: 0 }))
  );
  const [currentRound, setCurrentRound] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [verified, setVerified] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef(0);
  const autoStartedRef = useRef(false);
  const genesisTriggeredRef = useRef(false);

  const matchCount = rounds.filter(r => r.status === "match").length;
  const noMatchCount = rounds.filter(r => r.status === "no-match").length;
  const completedCount = matchCount + noMatchCount;
  const isRecognized = chain.phase === "recognized";

  const startVerification = useCallback(() => {
    const initial = Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending" as RoundStatus, samples: [] as number[], similarity: 0 }));
    const samples = proof?.samples;
    if (samples && samples.length > 0) {
      initial[0] = { status: "match", samples, similarity: 1 };
      setRounds(initial);
      setCurrentRound(1);
    } else {
      setRounds(initial);
      setCurrentRound(0);
    }
    setIsRunning(true);
    setVerified(false);
    setFailed(false);
  }, [proof?.samples]);

  // Auto-start when edna is ready and not already recognized
  useEffect(() => {
    if (!autoStartedRef.current && ednaInstance && !isRecognized) {
      autoStartedRef.current = true;
      startVerification();
    }
  }, [ednaInstance, isRecognized, startVerification]);

  // Run rounds
  useEffect(() => {
    if (!isRunning || currentRound >= TOTAL_ROUNDS || !ednaInstance) return;

    setRounds(prev => prev.map((r, i) => i === currentRound ? { ...r, status: "active" } : r));
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      if (elapsed >= ROUND_DURATION_MS) {
        if (timerRef.current) clearInterval(timerRef.current);

        const p = ednaInstance.getHumanProof();
        const samples = p.samples || [];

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

        setCurrentRound(prev => prev + 1);
      }
    }, 100);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isRunning, currentRound, ednaInstance]);

  // Check completion & auto-genesis
  useEffect(() => {
    if (!isRunning) return;
    if (matchCount >= REQUIRED_MATCHES) {
      setIsRunning(false);
      setVerified(true);
      if (!genesisTriggeredRef.current && chain.phase === "unrecognized") {
        genesisTriggeredRef.current = true;
        setTimeout(() => chain.startGenesis(), 500);
      }
    } else if (completedCount >= TOTAL_ROUNDS && matchCount < REQUIRED_MATCHES) {
      setIsRunning(false);
      setFailed(true);
      // Auto-retry after delay
      setTimeout(() => {
        autoStartedRef.current = false;
        startVerification();
      }, 3000);
    }
  }, [matchCount, completedCount, isRunning, chain, startVerification]);

  const state: VerificationState = {
    matchCount, completedCount, totalRounds: TOTAL_ROUNDS, requiredMatches: REQUIRED_MATCHES,
    verified, failed, isRunning, isRecognized, displayId: chain.displayId, chain, edna,
  };

  return (
    <VerificationContext.Provider value={state}>
      {children}
      {/* Floating verification indicator — only when not yet recognized */}
      {!isRecognized && (
        <div className="fixed bottom-4 right-4 z-50 pointer-events-none">
          <div className="rounded-xl border px-3 py-2 backdrop-blur-xl" style={{
            background: "hsl(var(--bloom-dark) / 0.9)",
            borderColor: verified ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--bloom-pink) / 0.15)",
          }}>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full" style={{
                backgroundColor: verified ? "hsl(var(--bloom-cyan))" : isRunning ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                animation: isRunning ? "pulse 1.5s ease infinite" : "none",
              }} />
              <span className="font-mono text-[8px] tracking-wider uppercase" style={{
                color: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink) / 0.7)",
              }}>
                {verified ? "✦ Verified" : failed ? "Retrying…" : `Scanning ${matchCount}/${REQUIRED_MATCHES}`}
              </span>
              {/* Mini progress */}
              <div className="w-12 h-1 bg-muted/20 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500" style={{
                  width: `${(completedCount / TOTAL_ROUNDS) * 100}%`,
                  background: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
                }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </VerificationContext.Provider>
  );
}

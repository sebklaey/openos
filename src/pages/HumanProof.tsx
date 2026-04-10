/**
 * /human — Embeddable Human Proof Verification
 * 
 * Pure human-or-robot check using 7 behavioral rounds.
 * No identity, no Genesis — just proof of humanity.
 * Designed for platforms to embed via iframe or redirect.
 * 
 * Query params:
 *   ?callback=<url>  — redirect after verification with ?verified=true&token=...
 *   ?embed=1         — minimal mode for iframe embedding
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useRef, useEffect, useCallback } from "react";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { useSearchParams, useNavigate } from "react-router-dom";

const TOTAL_ROUNDS = 7;
const REQUIRED_MATCHES = 5;
const ROUND_DURATION_MS = 4000;
const MATCH_THRESHOLD = 0.85;

function cosSim(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0, mA = 0, mB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; mA += a[i] * a[i]; mB += b[i] * b[i];
  }
  return mA && mB ? dot / (Math.sqrt(mA) * Math.sqrt(mB)) : 0;
}

type RoundStatus = "pending" | "active" | "match" | "no-match";

export default function HumanProof() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const callbackUrl = searchParams.get("callback");
  const isEmbed = searchParams.get("embed") === "1";

  const [edna, setEdna] = useState<EDNAInstance | null>(null);
  const [rounds, setRounds] = useState<Array<{ status: RoundStatus; samples: number[]; similarity: number }>>(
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

  // Load EDNA
  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/edna.js";
    script.onload = () => {
      const check = setInterval(() => {
        if ((window as any).EDNA) {
          clearInterval(check);
          const instance = new (window as any).EDNA();
          instance.observe(document.body);
          setEdna(instance);
        }
      }, 100);
      setTimeout(() => clearInterval(check), 10000);
    };
    document.head.appendChild(script);
  }, []);

  // Auto-start when EDNA is ready
  useEffect(() => {
    if (edna && !isRunning && !verified && !failed) {
      setRounds(Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending", samples: [], similarity: 0 })));
      setCurrentRound(0);
      setIsRunning(true);
    }
  }, [edna]);

  // Run rounds
  useEffect(() => {
    if (!isRunning || currentRound >= TOTAL_ROUNDS || !edna) return;

    setRounds(prev => prev.map((r, i) => i === currentRound ? { ...r, status: "active" } : r));
    startTimeRef.current = Date.now();

    timerRef.current = setInterval(() => {
      const elapsed = Date.now() - startTimeRef.current;
      const pct = Math.min(1, elapsed / ROUND_DURATION_MS);
      setRoundProgress(pct);

      if (pct >= 1) {
        if (timerRef.current) clearInterval(timerRef.current);
        const proof = edna.getHumanProof();
        const samples = proof.samples || [];

        setRounds(prev => {
          const updated = [...prev];
          updated[currentRound] = { ...updated[currentRound], samples };
          if (currentRound === 0) {
            updated[0] = { ...updated[0], status: "match", similarity: 1 };
          } else {
            const prevSamples = updated.filter((r, i) => i < currentRound && r.samples.length > 0);
            let maxSim = 0;
            for (const p of prevSamples) {
              const sim = cosSim(samples, p.samples);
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
  }, [isRunning, currentRound, edna]);

  // Check completion
  useEffect(() => {
    if (!isRunning) return;
    if (matchCount >= REQUIRED_MATCHES) {
      setIsRunning(false);
      setVerified(true);
      // Redirect if callback provided
      if (callbackUrl) {
        setTimeout(() => {
          const url = new URL(callbackUrl);
          url.searchParams.set("verified", "true");
          url.searchParams.set("match_count", String(matchCount));
          url.searchParams.set("total_rounds", String(TOTAL_ROUNDS));
          window.location.href = url.toString();
        }, 1500);
      }
      // Post message for iframe embed
      if (isEmbed) {
        window.parent?.postMessage({ type: "openos-human-proof", verified: true, matchCount }, "*");
      }
    } else if (completedCount >= TOTAL_ROUNDS && matchCount < REQUIRED_MATCHES) {
      setIsRunning(false);
      setFailed(true);
      if (isEmbed) {
        window.parent?.postMessage({ type: "openos-human-proof", verified: false, matchCount }, "*");
      }
    }
  }, [matchCount, completedCount, isRunning, callbackUrl, isEmbed]);

  const handleRetry = () => {
    setRounds(Array.from({ length: TOTAL_ROUNDS }, () => ({ status: "pending", samples: [], similarity: 0 })));
    setCurrentRound(0);
    setVerified(false);
    setFailed(false);
    setIsRunning(true);
  };

  const overallProgress = completedCount / TOTAL_ROUNDS;

  return (
    <div className={`min-h-screen bg-background ${isEmbed ? "" : "flex flex-col"}`}>
      {!isEmbed && (
        <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 hover:bg-muted/50 active:scale-95 transition-all">← Home</button>
              <span className="text-sm font-bold text-foreground">Human Proof</span>
            </div>
            <div className="flex items-center gap-2"><HamburgerMenu /><ThemeToggle /></div>
          </div>
        </header>
      )}
      <div className={`flex-1 flex items-center justify-center px-4 ${isEmbed ? "py-4" : "py-8"}`}>
      <div className="w-full max-w-md space-y-5">
        {/* Header */}
        {!isEmbed && (
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="white" strokeWidth="2" />
                  <circle cx="12" cy="12" r="4" fill="white" />
                </svg>
              </div>
              <span className="font-orbitron text-lg font-bold text-foreground">
                Open<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono">Human Proof Verification</p>
          </div>
        )}

        {/* Ball Game */}
        <BilliardBall active={isRunning} />
        {isRunning && (
          <p className="text-[9px] text-muted-foreground font-mono text-center opacity-60">
            ↑ Flick the ball while we verify you're human
          </p>
        )}

        {/* Verification Panel */}
        <div className="rounded-2xl border p-4" style={{
          background: "hsl(var(--card))",
          borderColor: verified ? "hsl(var(--bloom-cyan) / 0.3)" : failed ? "hsl(var(--destructive) / 0.3)" : "hsl(var(--border) / 0.5)",
        }}>
          {/* Status */}
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full" style={{
                backgroundColor: verified ? "hsl(var(--bloom-cyan))" : failed ? "hsl(var(--destructive))" : isRunning ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                boxShadow: isRunning ? "0 0 10px hsl(var(--bloom-pink) / 0.5)" : "none",
                animation: isRunning ? "pulse 1.5s ease infinite" : "none",
              }} />
              <span className="font-mono text-[10px] font-bold tracking-[2px] uppercase" style={{
                color: verified ? "hsl(var(--bloom-cyan))" : failed ? "hsl(var(--destructive))" : "hsl(var(--bloom-pink))",
              }}>
                {verified ? "✦ HUMAN VERIFIED" : failed ? "VERIFICATION FAILED" : isRunning ? "SCANNING..." : "LOADING..."}
              </span>
            </div>
            <span className="font-mono text-[10px] font-semibold" style={{
              color: verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
            }}>
              {matchCount}/{REQUIRED_MATCHES}
            </span>
          </div>

          {/* Progress bar */}
          <div className="mb-3">
            <div className="h-1.5 bg-muted/20 rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-300" style={{
                width: `${overallProgress * 100}%`,
                background: verified
                  ? "hsl(var(--bloom-cyan))"
                  : failed
                    ? "hsl(var(--destructive))"
                    : "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              }} />
            </div>
          </div>

          {/* Round dots */}
          <div className="flex justify-center gap-1.5 mb-3">
            {rounds.map((r, i) => (
              <div key={i} className="relative">
                <div className="w-5 h-5 rounded-full border flex items-center justify-center text-[7px] font-mono font-bold transition-all duration-300" style={{
                  borderColor: r.status === "match" ? "hsl(var(--bloom-cyan) / 0.4)"
                    : r.status === "no-match" ? "hsl(var(--destructive) / 0.4)"
                    : r.status === "active" ? "hsl(var(--bloom-pink) / 0.6)"
                    : "hsl(var(--border) / 0.3)",
                  background: r.status === "match" ? "hsl(var(--bloom-cyan) / 0.15)"
                    : r.status === "no-match" ? "hsl(var(--destructive) / 0.1)"
                    : r.status === "active" ? "hsl(var(--bloom-pink) / 0.1)"
                    : "transparent",
                  color: r.status === "match" ? "hsl(var(--bloom-cyan))"
                    : r.status === "no-match" ? "hsl(var(--destructive))"
                    : r.status === "active" ? "hsl(var(--bloom-pink))"
                    : "hsl(var(--muted-foreground) / 0.4)",
                }}>
                  {r.status === "match" ? "✓" : r.status === "no-match" ? "✗" : i + 1}
                </div>
                {r.status === "active" && (
                  <div className="absolute inset-0 rounded-full" style={{
                    background: `conic-gradient(hsl(var(--bloom-pink)) ${roundProgress * 360}deg, transparent 0deg)`,
                    opacity: 0.3,
                    mask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))",
                    WebkitMask: "radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px))",
                  }} />
                )}
              </div>
            ))}
          </div>

          {/* Result */}
          {verified && (
            <div className="text-center py-3 rounded-xl mt-2" style={{
              background: "hsl(var(--bloom-cyan) / 0.08)",
              border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
            }}>
              <div className="text-2xl mb-1">✦</div>
              <p className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                Human Confirmed
              </p>
              <p className="font-mono text-[9px] text-muted-foreground mt-1">
                {matchCount} of {TOTAL_ROUNDS} rounds matched · Behavioral proof verified
              </p>
              {callbackUrl && (
                <p className="font-mono text-[8px] text-muted-foreground mt-2 opacity-60">
                  Redirecting...
                </p>
              )}
            </div>
          )}

          {failed && (
            <div className="text-center py-3 rounded-xl mt-2" style={{
              background: "hsl(var(--destructive) / 0.08)",
              border: "1px solid hsl(var(--destructive) / 0.2)",
            }}>
              <p className="font-mono text-xs font-bold" style={{ color: "hsl(var(--destructive))" }}>
                Verification Failed
              </p>
              <p className="font-mono text-[9px] text-muted-foreground mt-1">
                Only {matchCount} of {REQUIRED_MATCHES} required matches
              </p>
              <button
                onClick={handleRetry}
                className="mt-3 px-4 py-1.5 rounded-lg font-mono text-[10px] font-bold transition-all hover:scale-105"
                style={{
                  background: "hsl(var(--bloom-pink))",
                  color: "white",
                }}
              >
                Try Again
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        {!isEmbed && (
          <div className="text-center space-y-2">
            <button
              onClick={() => navigate("/")}
              className="font-mono text-[10px] font-medium px-4 py-1.5 rounded-lg border border-border/60 transition-all hover:bg-secondary/50 active:scale-95"
            >
              ← Zurück zur Startseite
            </button>
            <p className="text-[9px] text-muted-foreground font-mono opacity-50">
              No passwords · No CAPTCHAs · Behavioral proof only
            </p>
            <p className="text-[8px] text-muted-foreground font-mono opacity-30">
              Powered by OpenOS · © Sebastian Kläy
            </p>
          </div>
        )}
      </div>
      </div>
      {!isEmbed && <AppFooter />}
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }`}</style>
    </div>
  );
}

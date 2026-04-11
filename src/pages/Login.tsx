import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";

export default function Login() {
  const ctx = useGlobalVerification();
  const navigate = useNavigate();
  const [showWelcome, setShowWelcome] = useState(false);

  // Auto-redirect when recognized — show welcome popup first
  useEffect(() => {
    if (ctx?.isRecognized) {
      setShowWelcome(true);
      const timer = setTimeout(() => {
        navigate("/", { replace: true });
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [ctx?.isRecognized, navigate]);

  const edna = ctx?.edna;
  const chain = ctx?.chain;
  const presenceChain = ctx?.presenceChain;

  const phase = edna?.phase || "collecting";
  const req = edna?.requirements;
  const waldoCertainty = edna?.waldoCertainty ?? 0;
  const chladniCount = edna?.chladniFlowerCount ?? 0;
  const chladniMatch = edna?.chladniMatch;
  const chainPhase = chain?.phase || "initializing";
  const displayId = chain?.displayId || "";
  const identityState = edna?.identityState || "scanning";
  const matchScore = edna?.matchScore ?? 0;

  // Progress calculation
  const checks = [
    req?.time, req?.events, req?.activeSignals,
    req?.coreSignals, req?.meanConf, req?.stable,
  ].filter(Boolean).length;
  const progress = Math.round((checks / 6) * 100);

  return (
    <PageLayout title="Login" maxWidth="max-w-lg">
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-full space-y-5">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="text-4xl">◈</div>
            <h1 className="font-orbitron text-xl font-bold text-foreground">
              {chainPhase === "verification-required" ? "Identität wird verifiziert…" : "Identität wird erkannt"}
            </h1>
            <p className="text-xs text-muted-foreground font-mono">
              {chainPhase === "verification-required"
                ? "Dein Gerät wurde erkannt — Chladni-Blumen werden abgeglichen"
                : "Spiele mit dem Ball — Dein Verhalten ist Dein Login"}
            </p>
            {displayId && (
              <p className="text-[10px] font-mono text-primary animate-pulse">{displayId}</p>
            )}
            {chladniMatch && chladniMatch.matchedFlowers > 0 && (
              <div className="text-[10px] font-mono text-green-400 animate-fade-in">
                🌸 {chladniMatch.matchedFlowers} Blumen matched — {(chladniMatch.confidence * 100).toFixed(0)}% Konfidenz
              </div>
            )}
            {identityState === "recognized" && (
              <div className="text-[10px] font-mono text-green-400 animate-fade-in">
                ◈ EDNA erkannt — {(matchScore * 100).toFixed(0)}% Match
                {displayId && <span className="block mt-1">User: {displayId}</span>}
              </div>
            )}
          </div>

          {/* Welcome Popup */}
          {showWelcome && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
              <div className="rounded-2xl border border-border/60 p-8 max-w-sm w-full text-center space-y-4" style={{ background: "hsl(var(--card))" }}>
                <div className="text-5xl">✦</div>
                <h2 className="font-orbitron text-lg font-bold text-foreground">You are Logged in</h2>
                <p className="text-sm text-muted-foreground font-mono">
                  Welcome <span className="text-primary font-bold">{displayId || "User"}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  You can now use the entire platform.
                </p>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full animate-pulse" style={{
                    width: "100%",
                    background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  }} />
                </div>
                <p className="text-[9px] text-muted-foreground font-mono">Weiterleitung in 3s…</p>
              </div>
            </div>
          )}

          {/* Billiard Ball — generates behavioral data */}
          <BilliardBall active={!showWelcome} />

          {/* Main Card */}
          <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
            
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                <span>Erkennung</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progress}%`,
                    background: progress >= 100
                      ? "hsl(140, 70%, 45%)"
                      : "hsl(var(--primary))",
                  }}
                />
              </div>
            </div>

            {/* Compact System Status */}
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="h-1.5 w-1.5 rounded-full" style={{
                  backgroundColor: phase === "crystallized" ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                  animation: phase !== "crystallized" ? "pulse 1.5s ease infinite" : "none",
                }} />
                <span className="text-[10px] font-mono text-foreground">
                  EDNA {phase === "crystallized" ? "✓" : "…"}
                </span>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="h-1.5 w-1.5 rounded-full" style={{
                  backgroundColor: presenceChain?.status.isActive ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                  animation: presenceChain?.status.isActive ? "pulse 1.5s ease infinite" : "none",
                }} />
                <span className="text-[10px] font-mono text-foreground">
                  Presence #{presenceChain?.status.blockCount ?? 0}
                </span>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="h-1.5 w-1.5 rounded-full" style={{
                  backgroundColor: chladniCount >= 3 ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                }} />
                <span className="text-[10px] font-mono text-foreground">
                  Chladni {chladniCount}/3
                </span>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="h-1.5 w-1.5 rounded-full" style={{
                  backgroundColor: chainPhase === "recognized" ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                }} />
                <span className="text-[10px] font-mono text-foreground capitalize">
                  {chainPhase === "recognized" ? "✓ Erkannt" : chainPhase.replace(/-/g, " ")}
                </span>
              </div>
            </div>

            {/* Requirements */}
            {req && (
              <div className="grid grid-cols-3 gap-1.5 text-[9px] font-mono">
                <div className={req.time ? "text-green-400" : "text-muted-foreground"}>
                  ⏱ {req.timeSec}s/45s
                </div>
                <div className={req.events ? "text-green-400" : "text-muted-foreground"}>
                  ⚡ {req.eventCount}/200
                </div>
                <div className={req.activeSignals ? "text-green-400" : "text-muted-foreground"}>
                  📡 {req.activeCount}/7
                </div>
                <div className={req.coreSignals ? "text-green-400" : "text-muted-foreground"}>
                  🧠 {req.coreCount}/5
                </div>
                <div className={req.meanConf ? "text-green-400" : "text-muted-foreground"}>
                  📊 {req.meanConfValue}%
                </div>
                <div className={req.stable ? "text-green-400" : "text-muted-foreground"}>
                  🔒 {req.stableCount}/8
                </div>
              </div>
            )}

            <div className="text-center text-[9px] font-mono text-muted-foreground">
              Waldo: {(waldoCertainty * 100).toFixed(0)}%
            </div>
          </div>

          {/* Verify Button */}
          <div className="text-center">
            <Link
              to="/verify"
              className="inline-block px-6 py-2.5 rounded-lg font-mono text-xs font-semibold transition-all border border-border/60 text-foreground hover:bg-primary hover:text-primary-foreground"
            >
              Developer Account erstellen →
            </Link>
          </div>

          <p className="text-[9px] text-center text-muted-foreground font-mono leading-relaxed">
            Spiele mit dem roten Ball, scrolle und tippe — das System lernt Dein Verhaltensmuster.
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

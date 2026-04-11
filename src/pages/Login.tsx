import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import PageLayout from "@/components/PageLayout";

export default function Login() {
  const ctx = useGlobalVerification();
  const navigate = useNavigate();

  // Auto-redirect when recognized
  useEffect(() => {
    if (ctx?.isRecognized) {
      navigate("/", { replace: true });
    }
  }, [ctx?.isRecognized, navigate]);

  const edna = ctx?.edna;
  const chain = ctx?.chain;
  const presenceChain = ctx?.presenceChain;

  const phase = edna?.phase || "collecting";
  const req = edna?.requirements;
  const identityState = edna?.identityState || "scanning";
  const waldoCertainty = edna?.waldoCertainty ?? 0;
  const chladniCount = edna?.chladniFlowerCount ?? 0;
  const chainPhase = chain?.phase || "initializing";

  // Progress calculation
  const checks = [
    req?.time, req?.events, req?.activeSignals,
    req?.coreSignals, req?.meanConf, req?.stable,
  ].filter(Boolean).length;
  const progress = Math.round((checks / 6) * 100);

  return (
    <PageLayout title="Login" maxWidth="max-w-lg">
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-full space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="text-4xl">◈</div>
            <h1 className="font-orbitron text-xl font-bold text-foreground">
              Identität wird erkannt
            </h1>
            <p className="text-xs text-muted-foreground font-mono">
              Interagiere mit der Seite — Dein Verhalten ist Dein Login
            </p>
          </div>

          {/* Main Card */}
          <div className="rounded-2xl border border-border/60 p-6 space-y-5" style={{ background: "hsl(var(--card))" }}>
            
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

            {/* System Status */}
            <div className="space-y-3">
              {/* System 1: EDNA */}
              <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{
                    backgroundColor: phase === "crystallized" ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                    animation: phase !== "crystallized" ? "pulse 1.5s ease infinite" : "none",
                  }} />
                  <span className="text-xs font-mono text-foreground">System 1 — EDNA</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {phase === "collecting" && "Sammle Signale…"}
                  {phase === "forming" && "Muster bilden sich…"}
                  {phase === "stabilizing" && "Stabilisierung…"}
                  {phase === "crystallized" && "✓ Kristallisiert"}
                </span>
              </div>

              {/* System 2: Presence Chain */}
              <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{
                    backgroundColor: presenceChain?.status.isActive ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                    animation: presenceChain?.status.isActive ? "pulse 1.5s ease infinite" : "none",
                  }} />
                  <span className="text-xs font-mono text-foreground">System 2 — Presence</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  Blöcke: {presenceChain?.status.blockCount ?? 0}
                </span>
              </div>

              {/* Chladni */}
              <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{
                    backgroundColor: chladniCount >= 3 ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                  }} />
                  <span className="text-xs font-mono text-foreground">Chladni Flowers</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {chladniCount} / 3
                </span>
              </div>

              {/* Blockchain Phase */}
              <div className="flex items-center justify-between p-3 rounded-lg" style={{ background: "hsl(var(--muted) / 0.5)" }}>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{
                    backgroundColor: chainPhase === "recognized" ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                  }} />
                  <span className="text-xs font-mono text-foreground">Chain Identity</span>
                </div>
                <span className="text-[10px] font-mono text-muted-foreground capitalize">
                  {chainPhase.replace(/-/g, " ")}
                </span>
              </div>
            </div>

            {/* Requirements Detail */}
            {req && (
              <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
                <div className={`p-2 rounded ${req.time ? "text-green-400" : "text-muted-foreground"}`}>
                  ⏱ Zeit: {req.timeSec}s / 45s
                </div>
                <div className={`p-2 rounded ${req.events ? "text-green-400" : "text-muted-foreground"}`}>
                  ⚡ Events: {req.eventCount} / 200
                </div>
                <div className={`p-2 rounded ${req.activeSignals ? "text-green-400" : "text-muted-foreground"}`}>
                  📡 Signale: {req.activeCount} / 7
                </div>
                <div className={`p-2 rounded ${req.coreSignals ? "text-green-400" : "text-muted-foreground"}`}>
                  🧠 Kern: {req.coreCount} / 5
                </div>
                <div className={`p-2 rounded ${req.meanConf ? "text-green-400" : "text-muted-foreground"}`}>
                  📊 Konfidenz: {req.meanConfValue}%
                </div>
                <div className={`p-2 rounded ${req.stable ? "text-green-400" : "text-muted-foreground"}`}>
                  🔒 Stabil: {req.stableCount} / 8
                </div>
              </div>
            )}

            {/* Waldo Certainty */}
            <div className="text-center">
              <span className="text-[10px] font-mono text-muted-foreground">
                Waldo-Certainty: {(waldoCertainty * 100).toFixed(0)}%
              </span>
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

          {/* Hint */}
          <p className="text-[10px] text-center text-muted-foreground font-mono leading-relaxed">
            Scrolle, tippe, bewege die Maus — das System lernt Dein einzigartiges Verhaltensmuster.<br />
            Kein Passwort nötig. Du bist Dein eigenes Login.
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

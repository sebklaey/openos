/**
 * /verify — Genesis + Identity Verification Page
 * 
 * Standalone: 3-sec button press for Dev Account genesis.
 * OAuth mode: Automatic verification flow for third-party integrations.
 */
import { useEffect, useState, useRef, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";
import ChladniVisualizer from "@/components/ChladniVisualizer";
import GenesisIgnition from "@/components/GenesisIgnition";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import PageLayout from "@/components/PageLayout";
import web4Logo from "@/assets/web4-logo.png";
import { getCertificateCount, exportCertificate, SYSTEM_ADDRESS } from "@/lib/gasless-text";
import { getSignCount } from "@/lib/auto-sign";
import { getConfidenceLevel, loadChladniVault, MIN_FLOWERS_FOR_GENESIS } from "@/lib/chladni-recognition";

const API_BASE = `https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1`;

export default function Verify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"collecting" | "issuing" | "done" | "error">("collecting");
  const issuedRef = useRef(false);

  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const state = params.get("state") || "";
  const isOAuthMode = !!clientId;

  useEffect(() => {
    if (isOAuthMode && !redirectUri) setError("Missing redirect_uri parameter");
  }, [isOAuthMode, redirectUri]);

  // OAuth mode: When Genesis is complete, issue token and redirect
  useEffect(() => {
    if (!isOAuthMode) return;
    if (!gv?.verified || issuedRef.current || error) return;
    if (!clientId || !redirectUri) return;

    issuedRef.current = true;
    setStatus("issuing");

    (async () => {
      try {
        const resp = await fetch(`${API_BASE}/issue-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: clientId,
            match_count: 20,
            total_rounds: 24,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error || "Token issue failed");
          setStatus("error");
          return;
        }

        const url = new URL(redirectUri);
        url.searchParams.set("token", data.token);
        url.searchParams.set("verified", "true");
        if (state) url.searchParams.set("state", state);

        setStatus("done");
        setTimeout(() => { window.location.href = url.toString(); }, 800);
      } catch (e: any) {
        setError(e.message);
        setStatus("error");
      }
    })();
  }, [gv?.verified, clientId, redirectUri, state, error, isOAuthMode]);

  // Standalone mode — Genesis + Identity
  if (!isOAuthMode) {
    return <StandaloneVerify navigate={navigate} gv={gv} />;
  }

  // OAuth mode
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <VerifyHeader />
        <div className="rounded-2xl border border-border/60 p-6" style={{ background: "hsl(var(--card))" }}>
          {error ? (
            <div className="space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full flex items-center justify-center" style={{ background: "hsl(var(--bloom-pink) / 0.15)" }}>
                <span className="text-lg">✗</span>
              </div>
              <p className="text-sm font-mono" style={{ color: "hsl(var(--bloom-pink))" }}>{error}</p>
              <button onClick={() => window.history.back()} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">← Back</button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center" style={{
                background: status === "done" ? "hsl(var(--bloom-cyan) / 0.15)" : "hsl(var(--bloom-pink) / 0.1)",
                border: `1px solid ${status === "done" ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--bloom-pink) / 0.2)"}`,
              }}>
                {status === "done" ? (
                  <span className="text-xl" style={{ color: "hsl(var(--bloom-cyan))" }}>✦</span>
                ) : (
                  <div className="w-5 h-5 rounded-full" style={{
                    border: "2px solid hsl(var(--bloom-pink))",
                    borderTopColor: "transparent",
                    animation: "spin 1s linear infinite",
                  }} />
                )}
              </div>
              <div>
                <h2 className="font-orbitron text-sm font-bold text-foreground mb-1">
                  {status === "collecting" && "Collecting Genesis Data"}
                  {status === "issuing" && "Creating Verification Token"}
                  {status === "done" && "Verified — Redirecting"}
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  {status === "collecting" && "Behavioral analysis in progress — play with the ball"}
                  {status === "issuing" && "Cryptographic proof is being generated"}
                  {status === "done" && `Returning to ${(() => { try { return new URL(redirectUri).hostname; } catch { return redirectUri; } })()}`}
                </p>
              </div>
              {status === "collecting" && (
                <div>
                  <BilliardBall active={true} />
                  <p className="text-[8px] text-muted-foreground font-mono mt-2 opacity-60">
                    ◈ Identity signals being collected · Genesis Protocol
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
        <p className="text-[8px] text-muted-foreground font-mono mt-4 opacity-60">
          Powered by OpenOS Human Identity Protocol · Genesis v2
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function VerifyHeader() {
  return (
    <div className="mb-8">
      <div className="inline-flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
          background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
        }}>
          <span className="text-white font-bold text-sm">O</span>
        </div>
        <span className="font-orbitron text-lg font-bold text-foreground">OpenOS</span>
      </div>
      <p className="text-xs text-muted-foreground font-mono">Human Identity Protocol — Verification</p>
    </div>
  );
}

function StandaloneVerify({ navigate, gv }: { navigate: (p: string) => void; gv: ReturnType<typeof useGlobalVerification> }) {
  const chain = gv?.chain;
  const edna = gv?.edna;
  const isRecognized = chain?.phase === "recognized";
  const isIgniting = chain?.phase === "genesis-pending" || chain?.phase === "anchoring" || chain?.phase === "genesis-verified";
  const certCount = getCertificateCount();
  const signCounts = getSignCount();
  const totalSigs = Object.values(signCounts).reduce((a, b) => a + b, 0);

  // 3-second button press for genesis
  const [holdProgress, setHoldProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const holdInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const holdStart = useRef(0);

  const startHold = useCallback(() => {
    if (isRecognized || isIgniting) return;
    holdStart.current = Date.now();
    setIsHolding(true);
    holdInterval.current = setInterval(() => {
      const elapsed = Date.now() - holdStart.current;
      const progress = Math.min(1, elapsed / 3000);
      setHoldProgress(progress);
      if (progress >= 1) {
        clearInterval(holdInterval.current!);
        holdInterval.current = null;
        setIsHolding(false);
        chain?.startGenesis();
      }
    }, 50);
  }, [isRecognized, isIgniting, chain]);

  const stopHold = useCallback(() => {
    if (holdInterval.current) {
      clearInterval(holdInterval.current);
      holdInterval.current = null;
    }
    setIsHolding(false);
    setHoldProgress(0);
  }, []);

  useEffect(() => {
    return () => { if (holdInterval.current) clearInterval(holdInterval.current); };
  }, []);

  // Chladni data
  const chladniMatch = edna?.chladniMatch;
  const lastFlower = edna?.lastChladniFlower;
  const sessionFlowers = edna?.chladniFlowerCount || 0;
  const chladniVaults = loadChladniVault();
  const vaultFlowers = chladniVaults.reduce((sum, v) => sum + v.flowers.length, 0);
  const totalFlowers = Math.max(sessionFlowers, vaultFlowers);
  const confLevel = chladniMatch ? getConfidenceLevel(chladniMatch.confidence) : null;
  const genesisReady = totalFlowers >= MIN_FLOWERS_FOR_GENESIS;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src={web4Logo} alt="Web4 Logo" width={48} height={48} className="shrink-0" />
            <div>
              <div className="text-[11px] font-medium tracking-wide text-muted-foreground mb-0.5">OpenOS · Beta</div>
              <div className="text-sm font-semibold tracking-wide text-foreground">
                Genesis Verification
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <HamburgerMenu />
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col items-center justify-start px-4 py-8">
      {/* Genesis Ignition animation (inline, not overlay) */}
      {isIgniting && (
        <div className="w-full max-w-md mb-6">
          <GenesisIgnition phase={chain?.phase || "initializing"} displayId={chain?.displayId || ""} identityHash={chain?.identityHash || ""} />
        </div>
      )}

      <div className="w-full max-w-md">
        {/* Already recognized — block duplicate creation */}
        {isRecognized && (
          <div className="rounded-2xl border border-border/60 p-6 mb-6 text-center" style={{ background: "hsl(var(--card))" }}>
            <div className="text-3xl mb-3">✦</div>
            <h2 className="font-orbitron text-sm font-bold text-foreground mb-2">
              Already Verified
            </h2>
            <p className="text-[10px] text-muted-foreground font-mono mb-4">
              You are already recognized as <span className="text-primary">HUMAN ·{chain?.identityHash?.slice(-3).toUpperCase() || "—"}</span>.<br/>
              Another account cannot be created.
            </p>
            <button onClick={() => navigate("/")} className="px-4 py-2 rounded-lg text-xs font-mono font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
              Back to Platform →
            </button>
          </div>
        )}

        {/* Genesis Button — Only when not recognized and not igniting */}
        {!isRecognized && !isIgniting && (
          <div className="rounded-2xl border border-border/60 p-6 mb-6 text-center" style={{ background: "hsl(var(--card))" }}>
            <h2 className="font-orbitron text-sm font-bold text-foreground mb-2">
              Web4 v2 — Genesis
            </h2>
            {!genesisReady ? (
              <div>
                <p className="text-[10px] text-muted-foreground font-mono mb-4">
                  Collecting Chladni flowers… {totalFlowers} / {MIN_FLOWERS_FOR_GENESIS} 🌸
                </p>
                <div className="h-2 w-full max-w-xs mx-auto rounded-full overflow-hidden mb-3" style={{ background: "hsl(var(--muted) / 0.3)" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{
                    width: `${Math.min(100, (totalFlowers / MIN_FLOWERS_FOR_GENESIS) * 100)}%`,
                    background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  }} />
                </div>
                <p className="text-[9px] text-muted-foreground font-mono">
                  Interact with the page — a new Chladni flower is created every 2s.
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[10px] text-muted-foreground font-mono mb-6">
                  ✦ {totalFlowers} Chladni flowers signed — Genesis ready!<br/>
                  Hold the button for 3 seconds.
                </p>

                {/* Hold button */}
                <div className="relative inline-block">
                  <button
                    onMouseDown={startHold}
                    onMouseUp={stopHold}
                    onMouseLeave={stopHold}
                    onTouchStart={startHold}
                    onTouchEnd={stopHold}
                    className="relative w-28 h-28 rounded-full border-2 transition-all duration-200 select-none touch-none"
                    style={{
                      borderColor: isHolding
                        ? `hsl(var(--bloom-pink) / ${0.4 + holdProgress * 0.6})`
                        : "hsl(var(--border) / 0.5)",
                      background: isHolding
                        ? `radial-gradient(circle, hsl(var(--bloom-pink) / ${holdProgress * 0.3}) 0%, transparent 70%)`
                        : "transparent",
                      boxShadow: isHolding
                        ? `0 0 ${holdProgress * 40}px hsl(var(--bloom-pink) / ${holdProgress * 0.4})`
                        : "none",
                    }}
                  >
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 100 100">
                      <circle
                        cx="50" cy="50" r="46"
                        fill="none"
                        stroke="hsl(var(--bloom-pink))"
                        strokeWidth="2"
                        strokeDasharray={`${holdProgress * 289} 289`}
                        strokeLinecap="round"
                        opacity={holdProgress > 0 ? 1 : 0}
                        className="transition-opacity"
                      />
                    </svg>
                    <div className="relative flex flex-col items-center justify-center h-full">
                      <span className="text-3xl">{holdProgress >= 1 ? "⚡" : "◎"}</span>
                      <span className="text-[8px] font-mono text-muted-foreground mt-1">
                        {isHolding ? `${((1 - holdProgress) * 3).toFixed(1)}s` : "GENESIS"}
                      </span>
                    </div>
                  </button>
                </div>

                {chain?.error && (
                  <p className="text-[10px] font-mono mt-3" style={{ color: "hsl(var(--bloom-pink))" }}>
                    {chain.error}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Identity Status Card */}
        <div className="rounded-2xl border border-border/60 p-6 space-y-5 mb-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full flex items-center justify-center shrink-0" style={{
              background: isRecognized ? "hsl(var(--bloom-cyan) / 0.12)" : "hsl(var(--bloom-pink) / 0.08)",
              border: `2px solid ${isRecognized ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border) / 0.4)"}`,
            }}>
              {isRecognized ? (
                <span className="text-2xl" style={{ color: "hsl(var(--bloom-cyan))" }}>✦</span>
              ) : (
                <div className="w-6 h-6 rounded-full" style={{
                  border: "2px solid hsl(var(--muted-foreground))",
                  borderTopColor: "transparent",
                  animation: "spin 1.5s linear infinite",
                }} />
              )}
            </div>
            <div>
              <h2 className="font-orbitron text-sm font-bold text-foreground">
                {isRecognized ? "Identity Verified" : "Identity Forming"}
              </h2>
              <p className="text-[10px] text-muted-foreground font-mono">
                {isRecognized
                  ? `Recognized as HUMAN ·${chain?.identityHash?.slice(-3).toUpperCase() || "—"}`
                  : "Behavioral analysis active — Genesis Protocol"}
              </p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border/40 p-3 text-center">
              <div className="font-mono text-lg font-bold text-primary">{certCount}</div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">Certificates</div>
            </div>
            <div className="rounded-xl border border-border/40 p-3 text-center">
              <div className="font-mono text-lg font-bold text-accent">{totalSigs}</div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">Signatures</div>
            </div>
            <div className="rounded-xl border border-border/40 p-3 text-center">
              <div className="font-mono text-lg font-bold text-foreground">{totalFlowers}</div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">Chladni 🌸</div>
            </div>
          </div>
        </div>

        {/* Chladni Flower Recognition Card */}
        <div className="rounded-2xl border border-border/60 p-6 space-y-4 mb-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center justify-between">
            <h3 className="font-orbitron text-xs font-bold text-foreground">Chladni Flower Recognition</h3>
            {confLevel && (
              <span className="text-[9px] font-mono px-2 py-0.5 rounded-full border" style={{
                color: confLevel.color,
                borderColor: confLevel.color,
              }}>
                {confLevel.emoji} {confLevel.level}
              </span>
            )}
          </div>

          {/* Live Chladni Visualizer */}
          {edna?.modes && edna.modes.length > 0 && (
            <div className="flex justify-center">
              <ChladniVisualizer
                modes={edna.modes}
                field={edna.field}
                confidence={edna.proof?.confidence || 0}
                size={200}
                isRecognized={isRecognized}
                identityHash={chain?.identityHash}
              />
            </div>
          )}

          {/* Match details */}
          {chladniMatch && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-muted-foreground">Flower Matches</span>
                <span className="text-foreground">{chladniMatch.matchedFlowers} / {chladniMatch.totalFlowers}</span>
              </div>
              <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--muted) / 0.3)" }}>
                <div className="h-full rounded-full transition-all duration-500" style={{
                  width: `${chladniMatch.confidence * 100}%`,
                  background: chladniMatch.matched
                    ? "hsl(var(--bloom-cyan))"
                    : "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                }} />
              </div>
              <p className="text-[9px] font-mono text-muted-foreground">
                Confidence: {(chladniMatch.confidence * 100).toFixed(1)}%
                {chladniMatch.matched && " · ✦ Recognized"}
              </p>
              {/* Individual flower matches */}
              {chladniMatch.matchDetails.length > 0 && (
                <div className="space-y-1 mt-2">
                  {chladniMatch.matchDetails.slice(0, 5).map((m, i) => (
                    <div key={i} className="flex items-center gap-2 text-[8px] font-mono">
                      <span>🌸</span>
                      <span className="text-muted-foreground">{m.flowerId}</span>
                      <span className="ml-auto" style={{ color: m.similarity >= 0.95 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))" }}>
                        {(m.similarity * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {!chladniMatch && (
            <p className="text-[9px] font-mono text-muted-foreground text-center">
              Chladni flowers are generated every 2s through your interactions…
            </p>
          )}
        </div>

        {/* Signature Tracks */}
        {totalSigs > 0 && (
          <div className="rounded-2xl border border-border/60 p-6 mb-6" style={{ background: "hsl(var(--card))" }}>
            <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground mb-3">
              EIP-712 Signatures
            </div>
            <div className="space-y-1.5">
              {Object.entries(signCounts).filter(([, v]) => v > 0).map(([track, count]) => (
                <div key={track} className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-foreground/80 uppercase">{track}</span>
                  <span className="text-[10px] font-mono text-accent">{count}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Security Tags */}
        <div className="flex flex-wrap justify-center gap-1.5 mb-6">
          {["EIP-712", "CNSA 2.0", "SHA-512", "0 Gas", "Chladni-Keys", "Post-Quantum"].map(tag => (
            <span key={tag} className="text-[8px] font-mono font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground border border-border/50">
              {tag}
            </span>
          ))}
        </div>

        {/* System Signer */}
        <div className="rounded-lg p-2 border border-border/30 mb-4" style={{ background: "hsl(var(--muted) / 0.3)" }}>
          <p className="text-[9px] text-muted-foreground font-mono text-center">
            System: <span className="text-foreground/70">{SYSTEM_ADDRESS.slice(0, 10)}…{SYSTEM_ADDRESS.slice(-6)}</span>
          </p>
        </div>

        {/* Navigation */}
        <div className="flex justify-center gap-3">
          <button onClick={() => navigate("/")} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">
            ← Home
          </button>
          <button onClick={() => navigate("/human")} className="text-xs text-primary hover:text-primary/80 font-mono transition-colors">
            ◈ Human Proof
          </button>
        </div>

        <p className="text-[8px] text-muted-foreground font-mono mt-3 opacity-60 text-center">
          Powered by OpenOS Human Identity Protocol · Genesis v2
        </p>
      </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
import { useEffect, useState, useMemo, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";
import { getDeviceGenesisLock, resolveHardwareDNAProfile, setDeviceGenesisLock, GENESIS_EPOCH } from "@/lib/hardware-dna";
import { supabase } from "@/integrations/supabase/client";
import { scopedGet, scopedSet } from "@/lib/scoped-storage";

export default function Login() {
  const ctx = useGlobalVerification();
  const navigate = useNavigate();
  const [showWelcome, setShowWelcome] = useState(false);
  const [deviceHash, setDeviceHash] = useState<string | null>(null);
  const [genesisLock, setGenesisLock] = useState<{ humanId: string; deviceHash: string } | null>(null);
  const [deviceDetected, setDeviceDetected] = useState(false);
  const [recoveryStatus, setRecoveryStatus] = useState<"idle" | "searching" | "found" | "failed">("idle");

  // Step 1: Detect device hardware + recover lost genesis lock
  useEffect(() => {
    (async () => {
      const profile = await resolveHardwareDNAProfile();
      const hash = profile.effectiveHash;
      const fallbackKeys = [...new Set([profile.effectiveHash, ...profile.legacyHashes].filter(Boolean))];

      setDeviceHash(hash);
      setDeviceDetected(true);
      let lock = getDeviceGenesisLock();

      // Recovery: If no genesis lock, check localStorage for identity hash
      if (!lock) {
        const storedHash = scopedGet("openos_identity_hash");
        if (storedHash) {
          // Identity exists but genesis lock is missing — restore it
          setDeviceGenesisLock(storedHash, hash, profile.canonicalHash, profile.legacyHashes);
          lock = getDeviceGenesisLock();
          console.log("[Login] Recovered genesis lock from stored identity:", storedHash.slice(0, 16));
        }
      }

      // Recovery 2: If still no lock, ask server for known sessions from this device
      // Sends behavioral vector so server can match against ALL known identities
      if (!lock) {
        setRecoveryStatus("searching");
        try {
          // Get current behavioral vector from local vault
          const { loadVault } = await import("@/lib/identity");
          const vault = loadVault();
          const behavioralVector = vault.length > 0 ? (vault[vault.length - 1].weightedVector || []) : [];

          const { data } = await supabase.functions.invoke("session-heartbeat", {
            body: {
              session_id: `recovery-${Date.now().toString(36)}`,
              identity_hash: "",
              browser_fingerprint: profile.canonicalHash,
              device_key: profile.canonicalHash,
              fallback_keys: fallbackKeys,
              behavioral_vector: behavioralVector,
              recovery_mode: true,
            },
          });
          if (data?.known_identity) {
            // Server found a known identity for this IP — restore genesis lock
            setDeviceGenesisLock(data.known_identity, hash, profile.canonicalHash, profile.legacyHashes);
            scopedSet("openos_identity_hash", data.known_identity);
            lock = getDeviceGenesisLock();
            setRecoveryStatus("found");
            console.log("[Login] Recovered identity from server:", data.known_identity.slice(0, 16));
            // Reload after short delay so the system picks up the restored lock
            setTimeout(() => window.location.reload(), 1500);
          } else {
            setRecoveryStatus("failed");
          }
        } catch {
          setRecoveryStatus("failed");
        }
      }

      setGenesisLock(lock);
    })();
  }, []);

  // Auto-redirect when recognized
  useEffect(() => {
    if (ctx?.isRecognized) {
      setShowWelcome(true);
      const timer = setTimeout(() => navigate("/", { replace: true }), 3000);
      return () => clearTimeout(timer);
    }
  }, [ctx?.isRecognized, navigate]);

  // ── FALLBACK AUTO-LOGIN: If GlobalVerification's auto-login doesn't fire ──
  // This catches race conditions in Farcaster mini app WebView
  const fallbackFiredRef = useRef(false);
  useEffect(() => {
    if (fallbackFiredRef.current) return;
    if (ctx?.isRecognized) return;
    const chain = ctx?.chain;
    const edna = ctx?.edna;
    if (!chain || !edna) return;
    if (chain.phase !== "verification-required") return;

    const hasHighConfidence = edna.identityState === "recognized" && edna.matchScore >= 0.995;
    if (!hasHighConfidence) return;

    // All conditions met but GlobalVerification didn't auto-login → force it
    console.log(
      `[Login/Fallback] ◈ EDNA ${(edna.matchScore * 100).toFixed(1)}% + phase=verification-required → forcing confirmVerification`
    );
    fallbackFiredRef.current = true;
    chain.confirmVerification();
  }, [ctx?.isRecognized, ctx?.chain?.phase, ctx?.edna?.identityState, ctx?.edna?.matchScore]);

  const edna = ctx?.edna;
  const chain = ctx?.chain;
  const presenceChain = ctx?.presenceChain;

  const chainPhase = chain?.phase || "initializing";
  const displayId = chain?.displayId || "";
  const identityState = edna?.identityState || "scanning";
  const matchScore = edna?.matchScore ?? 0;
  const waldoCertainty = edna?.waldoCertainty ?? 0;
  const chladniCount = edna?.chladniFlowerCount ?? 0;
  const chladniMatch = edna?.chladniMatch;
  const req = edna?.requirements;

  const checks = [
    req?.time, req?.events, req?.activeSignals,
    req?.coreSignals, req?.meanConf, req?.stable,
  ].filter(Boolean).length;
  const progress = Math.round((checks / 6) * 100);

  const hasUser = genesisLock !== null || chainPhase === "verification-required" || chainPhase === "recognized";
  const searchingUser = hasUser && chainPhase !== "recognized";
  // Consistent identity tag: always use identityHash last 3 chars (same as ShieldHero everywhere)
  const stableIdentityHash = chain?.identityHash || scopedGet("openos_identity_hash") || genesisLock?.humanId || "";
  const identityTag = stableIdentityHash ? stableIdentityHash.slice(-3).toUpperCase() : "";
  const targetId = identityTag ? `HUMAN ·${identityTag}` : displayId || null;

  // Current step for visual feedback
  const currentStep = useMemo(() => {
    if (!deviceDetected) return 0;
    if (!hasUser) return 1;
    if (chainPhase === "recognized") return 3;
    return 2; // searching/matching
  }, [deviceDetected, hasUser, chainPhase]);

  return (
    <PageLayout title="Login" maxWidth="max-w-lg">
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-full space-y-5">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="text-4xl">◈</div>
            <h1 className="font-orbitron text-xl font-bold text-foreground">
              {!deviceDetected
                ? "Detecting Hardware…"
                : !hasUser
                  ? "No User on this Device"
                  : chainPhase === "recognized"
                    ? "Logged In"
                    : "Searching for User…"}
            </h1>
          </div>

          {/* Welcome Popup */}
          {showWelcome && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-fade-in">
              <div className="rounded-2xl border border-border/60 p-8 max-w-sm w-full text-center space-y-4" style={{ background: "hsl(var(--card))" }}>
                <div className="text-5xl">✦</div>
                <h2 className="font-orbitron text-lg font-bold text-foreground">You are Logged in</h2>
                <p className="text-sm text-muted-foreground font-mono">
                  Welcome <span className="text-primary font-bold">HUMAN</span>
                  {identityTag && (
                    <span className="ml-1" style={{ color: "hsla(40, 70%, 65%, 0.9)" }}>
                      ·{identityTag}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">You can now use the entire platform.</p>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full animate-pulse" style={{
                    width: "100%",
                    background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  }} />
                </div>
                <p className="text-[9px] text-muted-foreground font-mono">Redirecting in 3s…</p>
              </div>
            </div>
          )}

          {/* Billiard Ball */}
          <BilliardBall active={!showWelcome} />

          {/* Device & Identity Detection Steps */}
          <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>

            {/* Step 1: Hardware Detection */}
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0" style={{
                background: deviceDetected ? "hsl(140, 70%, 45%)" : "hsl(var(--muted))",
                color: deviceDetected ? "#fff" : "hsl(var(--muted-foreground))",
              }}>
                {deviceDetected ? "✓" : "1"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono font-semibold text-foreground">Hardware Detection</p>
                {deviceDetected && deviceHash ? (
                  <p className="text-[10px] font-mono text-primary break-all">
                    Device: {deviceHash}
                  </p>
                ) : (
                  <p className="text-[10px] font-mono text-muted-foreground animate-pulse">
                    Reading constant hardware values…
                  </p>
                )}
              </div>
            </div>

            {/* Step 2: User Lookup */}
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0" style={{
                background: currentStep >= 2 ? "hsl(140, 70%, 45%)" : currentStep === 1 ? "hsl(45, 70%, 50%)" : "hsl(var(--muted))",
                color: currentStep >= 1 ? "#fff" : "hsl(var(--muted-foreground))",
                animation: currentStep === 1 && hasUser ? "pulse 1.5s ease infinite" : "none",
              }}>
                {currentStep >= 2 ? "✓" : "2"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono font-semibold text-foreground">User Lookup on Device</p>
                {hasUser && targetId ? (
                  <p className="text-[10px] font-mono text-primary animate-pulse">
                    Identity found: <span className="font-bold">{targetId}</span>
                  </p>
                ) : deviceDetected && !hasUser && recoveryStatus === "searching" ? (
                  <p className="text-[10px] font-mono text-muted-foreground animate-pulse">
                    🔍 Querying server for known identity on this device…
                  </p>
                ) : deviceDetected && !hasUser && recoveryStatus === "found" ? (
                  <p className="text-[10px] font-mono text-green-400">
                    ✓ Identity restored! Reloading page…
                  </p>
                ) : deviceDetected && !hasUser ? (
                  <p className="text-[10px] font-mono text-muted-foreground">
                    No registered user — <Link to="/verify" className="text-primary underline">Create account</Link>
                    {" or "}
                    <Link to="/recovery" className="text-primary underline">Start recovery</Link>
                  </p>
                ) : (
                  <p className="text-[10px] font-mono text-muted-foreground">Waiting for hardware…</p>
                )}
              </div>
            </div>

            {/* Step 3: Behavioral Matching */}
            <div className="flex items-start gap-3">
              <div className="mt-0.5 h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0" style={{
                background: chainPhase === "recognized" ? "hsl(140, 70%, 45%)" : searchingUser ? "hsl(45, 70%, 50%)" : "hsl(var(--muted))",
                color: searchingUser || chainPhase === "recognized" ? "#fff" : "hsl(var(--muted-foreground))",
                animation: searchingUser ? "pulse 1.5s ease infinite" : "none",
              }}>
                {chainPhase === "recognized" ? "✓" : "3"}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-mono font-semibold text-foreground">Behavioral Verification</p>
                {chainPhase === "recognized" ? (
                  <p className="text-[10px] font-mono text-green-400">
                    ◈ EDNA recognized — {(matchScore * 100).toFixed(0)}% Match → Logged in as HUMAN ·{identityTag}
                  </p>
                ) : searchingUser ? (
                  <div className="space-y-1">
                    <p className="text-[10px] font-mono text-muted-foreground animate-pulse">
                      Searching user {targetId} via behavior + Chladni flowers…
                    </p>
                    <div className="flex gap-3 text-[9px] font-mono text-muted-foreground">
                      <span className={waldoCertainty > 0.5 ? "text-green-400" : ""}>
                        EDNA {(waldoCertainty * 100).toFixed(0)}%
                      </span>
                      <span className={chladniCount >= 3 ? "text-green-400" : ""}>
                        Chladni {chladniCount}/3
                      </span>
                      {chladniMatch && chladniMatch.matchedFlowers > 0 && (
                        <span className="text-green-400">
                          🌸 {chladniMatch.matchedFlowers} matched
                        </span>
                      )}
                    </div>
                    {identityState === "recognized" && (
                      <p className="text-[10px] font-mono text-green-400 animate-pulse">
                        ◈ Match: {(matchScore * 100).toFixed(0)}% — Logging in…
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-[10px] font-mono text-muted-foreground">Waiting for user recognition…</p>
                )}
              </div>
            </div>

            {/* Progress bar */}
            {searchingUser && (
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-muted-foreground uppercase tracking-wider">
                  <span>Recognition</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{
                    width: `${progress}%`,
                    background: progress >= 100 ? "hsl(140, 70%, 45%)" : "hsl(var(--primary))",
                  }} />
                </div>
              </div>
            )}

            {/* Requirements detail */}
            {searchingUser && req && (
              <div className="grid grid-cols-3 gap-1.5 text-[9px] font-mono">
                <div className={req.time ? "text-green-400" : "text-muted-foreground"}>⏱ {req.timeSec}s/45s</div>
                <div className={req.events ? "text-green-400" : "text-muted-foreground"}>⚡ {req.eventCount}/200</div>
                <div className={req.activeSignals ? "text-green-400" : "text-muted-foreground"}>📡 {req.activeCount}/7</div>
                <div className={req.coreSignals ? "text-green-400" : "text-muted-foreground"}>🧠 {req.coreCount}/5</div>
                <div className={req.meanConf ? "text-green-400" : "text-muted-foreground"}>📊 {req.meanConfValue}%</div>
                <div className={req.stable ? "text-green-400" : "text-muted-foreground"}>🔒 {req.stableCount}/8</div>
              </div>
            )}
          </div>

          {/* Verify button — only when no user */}
          {!hasUser && deviceDetected && (
            <div className="text-center">
              <Link
                to="/verify"
                className="inline-block px-6 py-2.5 rounded-lg font-mono text-xs font-semibold transition-all border border-border/60 text-foreground hover:bg-primary hover:text-primary-foreground"
              >
                Create Developer Account →
              </Link>
            </div>
          )}

          <p className="text-[9px] text-center text-muted-foreground font-mono leading-relaxed">
            {hasUser
              ? "Play with the ball — the system verifies your behavior against your stored identity."
              : "No account found. Create one at /verify."}
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

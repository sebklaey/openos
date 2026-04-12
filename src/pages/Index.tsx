import { useState, useEffect, useRef } from "react";
import DevicePairing from "@/components/DevicePairing";
import EPsychogram from "@/components/EPsychogram";
import StressTestPanel from "@/components/StressTestPanel";
import AdversarialWaldo from "@/components/AdversarialWaldo";
import TemporalContext from "@/components/TemporalContext";
import web4Logo from "@/assets/web4-logo.png";
import CommunityGuardian from "@/components/CommunityGuardian";
import { useNavigate } from "react-router-dom";
import { useFarcaster } from "@/hooks/useFarcaster";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { useActivityLogger } from "@/hooks/useActivityLogger";
import { useSessionHeartbeat } from "@/hooks/useSessionHeartbeat";
import ChladniVisualizer from "@/components/ChladniVisualizer";
import CnsaEnvelopeDisplay from "@/components/CnsaEnvelopeDisplay";
import HeartBloom from "@/components/HeartBloom";
import GenesisButton from "@/components/GenesisButton";
import SignalGrid from "@/components/SignalGrid";
import CrystallizationStatus from "@/components/CrystallizationStatus";
import GenesisCalendar from "@/components/GenesisCalendar";
import BilliardBall from "@/components/BilliardBall";
import HamburgerMenu from "@/components/HamburgerMenu";
import AppFooter from "@/components/AppFooter";
import ShieldHero from "@/components/ShieldHero";
import { STABILITY_SNAPSHOTS } from "@/lib/identity";
import { getRegistryAddress } from "@/lib/blockchain";

export default function Index() {
  const gv = useGlobalVerification();
  const chain = gv?.chain;
  const edna = gv?.edna;

  const navigate = useNavigate();
  const { isReady: farcasterReady } = useFarcaster();
  const { log } = useActivityLogger(chain?.userWalletAddress);
  const confidence = edna?.proof?.confidence ?? 0;
  const genesisTriggeredRef = useRef(false);
  const [linkMode, setLinkMode] = useState(false);
  const [linkHumanId, setLinkHumanId] = useState("");

  const proof = edna?.proof;
  const modes = edna?.modes;
  const field = edna?.field;
  const getClassColor = edna?.getClassColor;
  const phase = edna?.phase;
  const requirements = edna?.requirements;
  const stableCount = edna?.stableCount;
  const ednaInstance = edna?.ednaInstance;

  const isRecognized = chain?.phase === "recognized";
  const isGenesisPending = chain?.phase === "genesis-pending" || chain?.phase === "genesis-verified" || chain?.phase === "anchoring";
  const isVerificationRequired = chain?.phase === "verification-required";
  const bgVerified = gv?.verified;
  // Device identity short tag: last 3 chars of identity hash (consistent everywhere)
  const identityTag = chain?.identityHash ? chain.identityHash.slice(-3).toUpperCase() : "";
  const walletTag = identityTag ? `·${identityTag}` : chain?.displayId;
  const crossBrowser = useSessionHeartbeat(chain?.identityHash || "", !!chain?.deviceHash);

  useEffect(() => {
    if (chain?.displayId) localStorage.setItem("openos-display-id", chain.displayId);
  }, [chain?.displayId]);

  // Old verification auto-confirm removed — Genesis Protocol only

  if (!gv || !chain || !edna) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src={web4Logo} alt="Web4 Logo" width={48} height={48} className="shrink-0" />
            <div>
              <div className="text-[11px] font-medium tracking-wide text-muted-foreground mb-0.5">OpenOS · Beta</div>
              <div className="text-sm font-semibold tracking-wide text-foreground">
                Human Identity Protocol
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {isRecognized && (
              <div className="font-mono text-[10px] font-medium px-2 py-1 rounded-lg bg-secondary text-secondary-foreground">
                {walletTag}
              </div>
            )}
            <ChainStatusBadge phase={chain.phase} />
            {/* Cross-Browser Detection Indicator */}
            {crossBrowser.isMultiBrowser && (
              <div className="flex items-center gap-1 px-2 py-1 rounded-full text-[8px] font-mono"
                style={{ background: "hsl(var(--bloom-cyan) / 0.1)", border: "1px solid hsl(var(--bloom-cyan) / 0.25)" }}>
                <span style={{ color: "hsl(var(--bloom-cyan))" }}>◉</span>
                <span className="text-muted-foreground">
                  {crossBrowser.activeBrowsers} Browser · {(crossBrowser.crossBrowserSimilarity * 100).toFixed(0)}% Match
                </span>
              </div>
            )}
            <HamburgerMenu />
          </div>
        </div>
      </header>

      {/* Phase progress bar */}
      <div className="mx-auto max-w-7xl px-4">
        <div className="h-[2px] bg-border/40 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-primary to-accent"
            style={{
              width: phase === "collecting" ? "15%" : phase === "forming" ? "35%" : phase === "stabilizing" ? `${35 + Math.min(65, stableCount / STABILITY_SNAPSHOTS * 65)}%` : "100%",
            }}
          />
        </div>
      </div>

      {/* Shield Hero Animation */}
      <ShieldHero isHumanRecognized={isRecognized} identityId={chain?.identityHash || ""} />

      <div className="mx-auto max-w-7xl px-4 py-3 pb-24">

        {/* Blockchain Identity Banner */}
        {isRecognized && (
          <div className="mb-4 bank-card-elevated overflow-hidden animate-in slide-in-from-top-4 fade-in duration-700">
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-2 w-2 rounded-full bg-accent" />
                <span className="text-[10px] font-medium tracking-wider uppercase text-accent">
                  {chain.txHash ? "Identity Signed" : "Identity Recognized"}
                </span>
                <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground">
                  BASE
                </span>
              </div>

              <p className="text-sm text-muted-foreground mb-1.5">Identified as:</p>
              <div className="font-display text-3xl font-bold tracking-wider mb-2 text-foreground">
                HUMAN
              </div>
              <p className="text-base font-medium mb-1 text-accent">
                I know you.
              </p>
              <p className="text-sm mb-1.5 text-muted-foreground">
                Welcome back. It's awesome you are here. Love. 💖
              </p>
              <p className="font-mono text-[11px] text-muted-foreground">
                Wallet: {walletTag} ·{" "}
                <span className="text-accent">{chain.txHash ? "Signature Verified ✦" : "Recognized"}</span>
              </p>

              {chain.txHash && (
                <div className="mt-3 pt-3 border-t border-border/50">
                  <span
                    className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    onClick={() => navigator.clipboard.writeText(chain.txHash!)}
                    title="Klicke zum Kopieren des Signatur-Hashs"
                  >
                    ✦ SIG: {chain.txHash.slice(0, 16)}…{chain.txHash.slice(-4)}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* E-Identity */}
        <div className="pt-3 space-y-4">
          {/* Genesis Protocol Calendar — always visible */}
          <GenesisCalendar protocol={gv!.edna.genesisProtocol} />

          {/* Device Pairing — connect multiple devices */}
          <DevicePairing identityHash={chain?.identityHash || ""} />

          <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />

          {/* Top row: HeartBloom + Status side by side */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Heart-Bloom Visualizer */}
            <div className="bank-card p-3 flex flex-col items-center justify-center">
              <div className="relative">
                <div className="rounded-xl overflow-hidden border border-border/50">
                  <HeartBloom
                    isRecognized={isRecognized}
                    isInteracting={chain.isInteracting}
                    identityHash={chain.identityHash}
                    size={200}
                  />
                </div>
                {isRecognized && (
                  <div className="absolute bottom-2 left-0 right-0 text-center">
                    <span className="glass px-2.5 py-0.5 rounded-lg font-mono text-[10px] tracking-widest text-accent">
                      {walletTag}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Right side: Status + Chladni */}
            <div className="flex flex-col gap-3">
              {/* Billiard Ball — always active for interaction */}
              <div className="bank-card p-3">
                <BilliardBall active={!isRecognized} />
                {!isRecognized && (
                  <div className="mt-2 text-center">
                    <span className="font-mono text-[9px] text-muted-foreground animate-pulse">
                      ◈ Collecting Genesis data…
                    </span>
                  </div>
                )}
                {!isRecognized && bgVerified && !isGenesisPending && (
                  <div className="mt-2 text-center">
                    <span className="font-mono text-[9px] text-accent">
                      ✦ Background verification complete — Ready for Genesis
                    </span>
                  </div>
                )}
              </div>

              {/* Genesis button — only when all 3 cycles complete AND cross-verified */}
              {bgVerified && !isRecognized && gv!.edna.genesisProtocol.isGenesisReady && (
                <div className="bank-card p-3">
                  {!linkMode ? (
                    <>
                      <GenesisButton
                        onGenesis={chain.startGenesis}
                        phase={chain.phase}
                        error={chain.error}
                      />
                      <div className="mt-2 text-center">
                        <button
                          onClick={() => setLinkMode(true)}
                          className="text-[10px] underline text-accent/70 transition-colors hover:text-accent"
                        >
                          Already have an identity? Link new device →
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-2 rounded-full bg-accent" />
                         <span className="text-[10px] font-semibold tracking-wide uppercase text-accent">
                          Link Device
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground leading-relaxed">
                        Enter your Human-ID from your other device (e.g. <span className="text-accent">0xABCD1234</span>).
                      </p>
                      <input
                        type="text"
                        value={linkHumanId}
                        onChange={e => setLinkHumanId(e.target.value)}
                        placeholder="0x… (Enter Human-ID)"
                        className="w-full bg-input border border-border rounded-xl text-sm font-mono px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none"
                      />
                      {chain.error && (
                        <div className="text-[10px] text-destructive">⚠ {chain.error}</div>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setLinkMode(false); setLinkHumanId(""); }}
                          className="flex-1 py-2 rounded-xl text-xs border border-border text-muted-foreground transition-all"
                        >
                          ← Back
                        </button>
                        <button
                          onClick={async () => {
                            if (linkHumanId.trim()) {
                              await chain.linkNewDevice(linkHumanId.trim());
                              setLinkMode(false);
                              setLinkHumanId("");
                            }
                          }}
                          disabled={!linkHumanId.trim()}
                          className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-40 ${
                            linkHumanId.trim() ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          Link
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Recognized state */}
              {isRecognized && (
                <div className="bank-card p-4 flex flex-col items-center gap-1 text-center">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">✦</span>
                    <span className="font-display text-sm font-bold tracking-wider text-accent">
                      IDENTIFIED AS HUMAN
                    </span>
                  </div>
                  <span className="text-xs font-medium text-accent">
                    I know you.
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground mt-1">
                    {walletTag} · Base Chain
                  </span>
                </div>
              )}

              {/* Processing states */}
              {!isRecognized && !bgVerified && chain.phase !== "unrecognized" && !isGenesisPending && (
                <div className="bank-card p-4 text-xs text-muted-foreground text-center">
                  {chain.phase === "initializing" ? "Extracting Hardware DNA…" : 
                   chain.phase === "scanning" ? "Querying Blockchain…" :
                   chain.phase === "error" ? `Error: ${chain.error}` : 
                   "Processing…"}
                </div>
              )}

              {/* Chladni Pattern */}
              <div className="bank-card p-3 flex flex-col items-center">
                <div className="rounded-xl overflow-hidden border border-border/30">
                  <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={140} isRecognized={isRecognized} identityHash={chain.identityHash} />
                </div>
                <span className="mt-1.5 text-[9px] font-medium tracking-wider uppercase text-primary/60">
                  Behavioral DNA
                </span>
              </div>
            </div>
          </div>

          {/* Human Proof Shield — Value Proposition */}
          <div className="bank-card p-5 space-y-4">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20">
                <div className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                <span className="text-[10px] font-semibold tracking-widest uppercase text-accent">Bot Detection Shield · Active</span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-wide text-foreground">
                Make the Web Human-Only.
              </h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                Not just a one-time check — <span className="text-accent font-medium">continuous live verification</span> throughout the entire session. 
                No bot gets through. No fake account survives. Free forever.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
              { value: "LIVE", label: "Continuous Proof", sub: "Not one-time — every second", cls: "text-accent" },
              { value: `${proof?.signalCount ?? 0}`, label: "Active Signals", sub: "Behavioral biometrics", cls: "text-primary" },
              { value: "0 Gas", label: "EIP-712 Signed", sub: "Server-side · Base L2", cls: "text-accent" },
              { value: "FREE", label: "Forever", sub: "No bots. No cost.", cls: "text-primary" },
              ].map((s, i) => (
                <div key={i} className="bank-card p-3 text-center">
                  <div className={`font-mono text-lg font-bold ${s.cls}`}>{s.value}</div>
                  <div className="text-[9px] font-semibold tracking-wider uppercase text-muted-foreground mt-0.5">{s.label}</div>
                  <div className="text-[8px] text-muted-foreground/60 mt-0.5">{s.sub}</div>
                </div>
              ))}
            </div>

            <div className="text-center space-y-1.5 pt-2 border-t border-border/30">
              <p className="text-xs text-muted-foreground">
                🛡️ The biggest problem of the web — solved. Together.
              </p>
              <p className="text-[10px] text-muted-foreground/70">
                Human Proof API detects bots & AI in real-time. No CAPTCHAs. No friction. Just proof you're human — continuously.
              </p>
            </div>
          </div>

          {/* Live Stats row */}
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: "Events", value: proof?.events ?? 0, cls: "text-muted-foreground" },
              { label: "Signals", value: proof?.signalCount ?? 0, cls: "text-primary" },
              { label: "Stability", value: `${Math.min(stableCount, STABILITY_SNAPSHOTS)}/${STABILITY_SNAPSHOTS}`, cls: stableCount >= STABILITY_SNAPSHOTS ? "text-accent" : "text-primary/70" },
              { label: "Time", value: `${Math.floor(proof?.elapsed ?? 0)}s`, cls: "text-muted-foreground" },
            ].map((s, i) => (
              <div key={i} className="bank-card p-3 text-center">
                <div className={`font-mono text-lg font-semibold ${s.cls}`}>{s.value}</div>
                <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Signal Analysis */}
          <div className="bank-card p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[11px] font-medium tracking-wide uppercase text-primary/70">
                Live Signal Analysis
              </span>
              <span className="text-[9px] text-muted-foreground">● CORE · ○ device</span>
            </div>
            <SignalGrid signals={proof?.signals ?? {}} getClassColor={getClassColor} />
          </div>

          {/* CNSA 2.0 Integrity Envelopes */}
          <CnsaEnvelopeDisplay identityHash={chain.identityHash || ""} />

          {/* ePsychogram — Weekly MT-Analysis */}
          <EPsychogram identityHash={chain.identityHash || ""} />

          {/* Stress-Test — Cold-Start Precision */}
          <StressTestPanel identityHash={chain.identityHash || ""} ednaInstance={ednaInstance || null} modes={modes || []} />

          {/* Adversarial Waldo — "Bet he's NOT the same" */}
          <AdversarialWaldo identityHash={chain.identityHash || ""} ednaInstance={ednaInstance || null} modes={modes || []} />

          {/* Track 5 — Temporal Context & Mood Analysis */}
          <TemporalContext
            ednaConfidence={confidence}
            chladniCoherence={modes?.length ? 0.7 : 0}
            waldoCertainty={0.5}
            interactionRate={proof?.events ? proof.events / Math.max(1, proof.elapsed) * 60 : 0}
            identityHash={chain.identityHash || ""}
          />

          {/* Track 6 — Community Guardian: Hüter der Allgemeinheit */}
          <CommunityGuardian
            identityHash={chain.identityHash || ""}
            currentVector={proof?.signals ? Object.values(proof.signals).map(v => typeof v === 'number' ? v : 0) : []}
          />

          {/* Contract info + Input row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bank-card p-3">
              <div className="text-[9px] font-medium tracking-wide uppercase text-muted-foreground mb-2">Infrastructure</div>
              <div className="font-mono text-[9px] text-muted-foreground space-y-1.5">
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Registry</span>
                  <span className="text-accent/60 break-all text-right">{getRegistryAddress()}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Network</span>
                  <span className="text-accent/60">Base Mainnet</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Device Hash</span>
                  <span className="text-primary/60 break-all text-right">{chain.deviceHash || "—"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">E-DNA ID</span>
                  <span className="text-accent/60 break-all text-right">{chain.displayId || "—"}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="shrink-0">Identity Hash</span>
                  <span className="text-foreground break-all text-right">{chain.identityHash || "—"}</span>
                </div>
              </div>
            </div>

            <div className="bank-card p-3 flex flex-col justify-center">
              <div className="text-[9px] font-medium tracking-wide uppercase text-muted-foreground mb-2">Pattern Input</div>
              <input
                type="text"
                placeholder="Type to shape your pattern…"
                className="w-full bg-input border border-border rounded-xl text-sm px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/30"
              />
            </div>
          </div>
        </div>
      </div>

      <AppFooter />
    </div>
  );
}

/** Chain status badge component */
function ChainStatusBadge({ phase }: { phase: string }) {
  const colors: Record<string, { label: string; variant: string }> = {
    initializing: { label: "INIT", variant: "muted" },
    scanning: { label: "SCANNING", variant: "accent" },
    unrecognized: { label: "NEW DEVICE", variant: "primary" },
    "verification-required": { label: "VERIFY", variant: "primary" },
    "genesis-pending": { label: "GENESIS…", variant: "primary" },
    "genesis-verified": { label: "VERIFIED ✦", variant: "accent" },
    anchoring: { label: "ANCHORING…", variant: "accent" },
    recognized: { label: "✦ HUMAN", variant: "accent" },
    error: { label: "ERROR", variant: "destructive" },
  };

  const c = colors[phase] || colors.initializing;
  const isActive = phase === "recognized" || phase === "scanning";

  return (
    <div className={`text-[10px] font-medium tracking-wide px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
      c.variant === "accent" ? "border-accent/30 bg-accent/8 text-accent" :
      c.variant === "primary" ? "border-primary/30 bg-primary/8 text-primary" :
      c.variant === "destructive" ? "border-destructive/30 bg-destructive/8 text-destructive" :
      "border-border bg-secondary text-muted-foreground"
    }`}>
      <span className={`h-1.5 w-1.5 rounded-full ${
        c.variant === "accent" ? "bg-accent" :
        c.variant === "primary" ? "bg-primary" :
        c.variant === "destructive" ? "bg-destructive" :
        "bg-muted-foreground"
      } ${isActive ? "animate-pulse" : ""}`} />
      {c.label}
    </div>
  );
}


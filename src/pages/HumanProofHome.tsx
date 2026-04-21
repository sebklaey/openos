/**
 * HumanProofHome — RFC/Paper-style landing page
 * Human Proof + Human Identity + Smart Wallet + Genesis Moment to start signature chain
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import BilliardBall from "@/components/BilliardBall";
import LiveSignatureChain from "@/components/LiveSignatureChain";

const SIGNAL_LABELS: Record<string, string> = {
  timingDistribution: "timing dist.",
  timingEntropy: "timing entropy",
  autocorrelation: "autocorrel.",
  naturalDrift: "natural drift",
  pathCurvature: "path curvature",
  speedVariation: "speed var.",
  scrollBehavior: "scroll bhvr.",
  clickDuration: "click dur.",
  readingPauses: "read pauses",
  interactionMap: "interact. map",
  corrections: "corrections",
  typingBursts: "typing bursts",
  eventRate: "event rate",
};
const ALL_SIGNALS = Object.keys(SIGNAL_LABELS);

export default function HumanProofHome() {
  const gv = useGlobalVerification();
  const navigate = useNavigate();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<{ x: number; y: number; vx: number; vy: number }[]>([]);
  const vibrationRef = useRef(1.0);
  const fieldRef = useRef<EDNAForceField | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const [statement, setStatement] = useState("");
  const [anchorLog, setAnchorLog] = useState<string>("Awaiting interaction…");
  const [anchorBusy, setAnchorBusy] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setIsInstalled(standalone);
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    const installed = () => { setIsInstalled(true); setInstallPrompt(null); };
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  const handleInstall = async () => {
    if (installPrompt) {
      installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === "accepted") setInstallPrompt(null);
    } else {
      const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
      alert(isIOS
        ? "Auf iOS: Teilen-Symbol → 'Zum Home-Bildschirm' tippen."
        : "Im Browser-Menü → 'App installieren' oder 'Zum Startbildschirm hinzufügen' wählen.");
    }
  };
  const SZ = 512;
  const RES = 64;
  const N = 2400;

  const proof = gv?.edna?.proof;
  const phase = gv?.chain?.phase;
  const isRecognized = gv?.isRecognized;
  const displayId = gv?.displayId;
  const signals = (proof?.signals || {}) as Record<string, number>;
  const confidence = proof?.confidence ?? 0;
  const events = proof?.events ?? 0;
  const elapsed = proof?.elapsed ?? 0;
  const ednaHash = proof?.hash ?? "edna_00000000";
  const classification = proof?.classification ?? "gathering_data";
  const activeSignalCount = Object.keys(signals).length;

  const status: "human" | "uncertain" | "bot" =
    classification === "human" || classification === "likely_human"
      ? "human"
      : classification === "bot" || classification === "likely_bot"
      ? "bot"
      : "uncertain";

  // ── Canvas setup + particle init
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    cv.width = SZ;
    cv.height = SZ;
    particlesRef.current = Array.from({ length: N }, () => ({
      x: Math.random() * SZ,
      y: Math.random() * SZ,
      vx: (Math.random() - 0.5) * 2,
      vy: (Math.random() - 0.5) * 2,
    }));
    const tick = () => {
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const field = fieldRef.current;
      vibrationRef.current = Math.max(0.08, vibrationRef.current * 0.992);
      ctx.fillStyle = "rgba(240,237,230,0.18)";
      ctx.fillRect(0, 0, SZ, SZ);
      const ps = particlesRef.current;
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        if (field) {
          const fx = Math.max(0, Math.min(RES - 1, Math.floor((p.x / SZ) * RES)));
          const fy = Math.max(0, Math.min(RES - 1, Math.floor((p.y / SZ) * RES)));
          const fi = fy * RES + fx;
          p.vx += field.fx[fi] * 18;
          p.vy += field.fy[fi] * 18;
        }
        const v = vibrationRef.current;
        p.vx += (Math.random() - 0.5) * v * 3.5;
        p.vy += (Math.random() - 0.5) * v * 3.5;
        p.vx *= 0.82;
        p.vy *= 0.82;
        const sp = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (sp > 6) { p.vx = (p.vx / sp) * 6; p.vy = (p.vy / sp) * 6; }
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x += SZ; if (p.x >= SZ) p.x -= SZ;
        if (p.y < 0) p.y += SZ; if (p.y >= SZ) p.y -= SZ;
        const alpha = 0.55 + Math.min(0.4, sp * 0.08);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 0.9, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(15,14,12,${alpha})`;
        ctx.fill();
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  // ── Update force field when modes change
  useEffect(() => {
    const modes = gv?.edna?.modes;
    if (!modes || !modes.length) return;
    const E = (window as unknown as { EDNA?: { forceField: (m: EDNAMode[], r: number) => EDNAForceField } }).EDNA;
    if (E?.forceField) {
      fieldRef.current = E.forceField(modes, RES);
      vibrationRef.current = Math.min(1.0, vibrationRef.current + 0.25);
    }
  }, [gv?.edna?.modes]);

  // ── Genesis Moment: user explicitly starts the Signature Chain
  const handleGenesis = () => {
    if (isRecognized) return;
    if (confidence < 0.3) {
      setAnchorLog("Keep interacting — move, scroll, type. Build entropy before igniting Genesis.");
      return;
    }
    try {
      localStorage.setItem("openos_presence_chain_started", "1");
    } catch {}
    setAnchorLog("⚡ Genesis ignited — Signature Chain der Smart Wallet startet jetzt.");
    window.dispatchEvent(new CustomEvent("openos:genesis-started"));
  };

  // ── Share HUMAN badge to Farcaster (only when 100% confidence reached)
  const handleShareHuman = async () => {
    const text =
      "I just hit 100% HUMAN on OpenOS — verified by behavioral biometrics, anchored on Base. " +
      "No CAPTCHA. No KYC. Just my Chladni resonance. https://openos.space";
    const imageUrl = "https://openos.space/human-verified-share.jpg";
    const siteUrl = "https://openos.space";
    try {
      const { default: sdk } = await import("@farcaster/frame-sdk");
      const composer = (sdk.actions as unknown as {
        composeCast?: (opts: { text: string; embeds?: string[] }) => Promise<unknown>;
      }).composeCast;
      if (composer) {
        await composer({ text, embeds: [imageUrl, siteUrl] });
        return;
      }
      const intent = `https://warpcast.com/~/compose?text=${encodeURIComponent(text)}&embeds[]=${encodeURIComponent(imageUrl)}&embeds[]=${encodeURIComponent(siteUrl)}`;
      await sdk.actions.openUrl(intent);
    } catch {
      const intent = `https://warpcast.com/~/compose?text=${encodeURIComponent(text)}&embeds[]=${encodeURIComponent(imageUrl)}&embeds[]=${encodeURIComponent(siteUrl)}`;
      window.open(intent, "_blank");
    }
  };

  const handleAnchor = async () => {
    if (!statement.trim()) {
      setAnchorLog("Statement required.");
      return;
    }
    if (confidence < 0.3) {
      setAnchorLog(`Confidence too low (${Math.round(confidence * 100)}%). Interact more first.`);
      return;
    }
    if (!isRecognized) {
      setAnchorLog("Identity not yet recognized. Trigger Genesis Moment first.");
      return;
    }
    setAnchorBusy(true);
    setAnchorLog("Signing statement to signature chain…");
    try {
      const { storeHashCnsa } = await import("@/lib/gasless-text");
      const payload = JSON.stringify({
        statement: statement.trim(),
        ednaHash,
        confidence: Math.round(confidence * 1000),
        timestamp: Math.floor(Date.now() / 1000),
        signer: displayId,
      });
      const addr = gv?.chain?.identityHash || displayId || "0x0";
      const result = await storeHashCnsa(addr, payload);
      if (result.success) {
        setAnchorLog(`✓ Anchored. sig: ${result.sigHash?.slice(0, 24) || "ok"}…`);
        setStatement("");
      } else {
        setAnchorLog(`<span class="err">Anchor failed: ${result.error || "unknown"}</span>`);
      }
    } catch (e) {
      setAnchorLog(`Error: ${(e as Error).message}`);
    } finally {
      setAnchorBusy(false);
    }
  };

  return (
    <div className="rfc-page">
      <style>{`
        :root {
          --rfc-paper: hsl(48 25% 92%);
          --rfc-white: hsl(50 25% 96%);
          --rfc-ink: hsl(60 8% 6%);
          --rfc-dim: hsl(50 8% 35%);
          --rfc-rule: hsl(45 12% 76%);
          --rfc-human: hsl(140 50% 32%);
          --rfc-uncertain: hsl(45 55% 35%);
          --rfc-bot: hsl(0 50% 32%);
          --rfc-mono: 'JetBrains Mono', 'Courier Prime', 'Courier New', monospace;
          --rfc-serif: 'Tinos', Georgia, serif;
        }
        .rfc-page { background: var(--rfc-paper); color: var(--rfc-ink); font-family: var(--rfc-serif); min-height: 100vh; position: relative; }
        .rfc-page::before {
          content: ''; position: fixed; inset: 0; z-index: 0; opacity: 0.025; pointer-events: none;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
          background-size: 128px;
        }
        .rfc-nav { position: sticky; top: 0; z-index: 50; background: hsl(48 25% 92% / 0.92); backdrop-filter: blur(12px); border-bottom: 1px solid var(--rfc-rule); }
        .rfc-nav-inner { max-width: 720px; margin: 0 auto; padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; }
        .rfc-nav-brand { font-family: var(--rfc-mono); font-size: 11px; letter-spacing: 0.15em; text-transform: uppercase; color: var(--rfc-ink); font-weight: 700; }
        .rfc-page-inner { position: relative; z-index: 1; max-width: 680px; margin: 0 auto; padding: 48px 24px 80px; }
        .rfc-header { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-family: var(--rfc-mono); font-size: 12px; color: var(--rfc-dim); border-bottom: 1px solid var(--rfc-rule); padding-bottom: 24px; margin-bottom: 36px; line-height: 1.8; }
        .rfc-header .right { text-align: right; }
        .rfc-header strong { color: var(--rfc-ink); }
        .rfc-title-block { text-align: center; margin-bottom: 44px; }
        .rfc-title-block h1 { font-family: var(--rfc-mono); font-size: 15px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--rfc-ink); margin-bottom: 8px; }
        .rfc-subtitle { font-family: var(--rfc-serif); font-style: italic; font-size: 13px; color: var(--rfc-dim); }
        .rfc-section { margin-bottom: 36px; }
        .rfc-section-num { font-family: var(--rfc-mono); font-size: 11px; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; color: var(--rfc-dim); margin-bottom: 6px; }
        .rfc-section h2 { font-family: var(--rfc-serif); font-size: 18px; font-weight: 700; color: var(--rfc-ink); margin-bottom: 14px; border-bottom: 1px solid var(--rfc-rule); padding-bottom: 8px; }
        .rfc-section p { font-size: 14.5px; color: var(--rfc-ink); margin-bottom: 12px; max-width: 60ch; line-height: 1.6; }
        .status-panel { background: var(--rfc-white); border: 1px solid var(--rfc-rule); border-left: 3px solid var(--rfc-human); padding: 20px 24px; margin: 20px 0; transition: all 0.6s ease; }
        .status-panel.uncertain { border-left-color: var(--rfc-uncertain); }
        .status-panel.bot { border-left-color: var(--rfc-bot); }
        .status-panel.human { background: hsl(140 50% 32% / 0.04); }
        .status-label { font-family: var(--rfc-mono); font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--rfc-dim); margin-bottom: 8px; }
        .status-value { font-family: var(--rfc-mono); font-size: 32px; font-weight: 700; color: var(--rfc-human); transition: color 0.6s; letter-spacing: -0.02em; }
        .status-panel.uncertain .status-value { color: var(--rfc-uncertain); }
        .status-panel.bot .status-value { color: var(--rfc-bot); }
        .status-class { font-family: var(--rfc-mono); font-size: 11px; color: var(--rfc-dim); margin-top: 4px; letter-spacing: 0.1em; }
        .status-hash { font-family: var(--rfc-mono); font-size: 11px; color: var(--rfc-dim); margin-top: 12px; padding-top: 12px; border-top: 1px dashed var(--rfc-rule); word-break: break-all; }
        .status-hash span { color: var(--rfc-ink); }
        .signal-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--rfc-rule); border: 1px solid var(--rfc-rule); margin: 16px 0; }
        .signal-cell { background: var(--rfc-white); padding: 10px 12px; font-family: var(--rfc-mono); font-size: 11px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
        .signal-name { color: var(--rfc-dim); font-size: 10px; letter-spacing: 0.05em; flex: 1; }
        .signal-bar-wrap { width: 60px; height: 3px; background: var(--rfc-rule); flex-shrink: 0; }
        .signal-bar { height: 100%; background: var(--rfc-human); transition: width 1s ease, background 0.5s; }
        .signal-bar.low { background: var(--rfc-bot); }
        .signal-bar.mid { background: var(--rfc-uncertain); }
        .signal-val { width: 32px; text-align: right; color: var(--rfc-ink); font-size: 10px; flex-shrink: 0; }
        .chladni-wrap { position: relative; margin: 20px 0; border: 1px solid var(--rfc-rule); background: var(--rfc-white); }
        .chladni-label { position: absolute; top: 8px; left: 10px; font-family: var(--rfc-mono); font-size: 9px; letter-spacing: 0.15em; text-transform: uppercase; color: var(--rfc-dim); z-index: 1; }
        .chladni-canvas { display: block; width: 100%; height: auto; image-rendering: pixelated; }
        .field-label { font-family: var(--rfc-mono); font-size: 10px; letter-spacing: 0.15em; text-transform: uppercase; color: var(--rfc-dim); margin-bottom: 6px; display: block; }
        .rfc-input { width: 100%; font-family: var(--rfc-mono); font-size: 13px; color: var(--rfc-ink); background: var(--rfc-white); border: 1px solid var(--rfc-rule); padding: 10px 12px; resize: vertical; outline: none; line-height: 1.5; min-height: 80px; }
        .rfc-input:focus { border-color: var(--rfc-ink); }
        .btn-row { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
        .rfc-btn { font-family: var(--rfc-mono); font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; padding: 9px 18px; border: 1px solid var(--rfc-ink); background: transparent; color: var(--rfc-ink); cursor: pointer; transition: all 0.15s; white-space: nowrap; }
        .rfc-btn:hover:not(:disabled) { background: var(--rfc-ink); color: var(--rfc-paper); }
        .rfc-btn:disabled { opacity: 0.35; cursor: not-allowed; }
        .rfc-btn.primary { background: var(--rfc-ink); color: var(--rfc-paper); }
        .rfc-btn.primary:hover:not(:disabled) { background: var(--rfc-dim); }
        .anchor-log { margin-top: 16px; font-family: var(--rfc-mono); font-size: 11px; color: var(--rfc-dim); line-height: 1.9; min-height: 24px; }
        .anchor-log .err { color: var(--rfc-bot); }
        footer, footer.glass {
          background: hsl(48 25% 92% / 0.92) !important;
          backdrop-filter: blur(12px);
          border-top: 1px solid var(--rfc-rule) !important;
          font-family: var(--rfc-mono) !important;
          color: var(--rfc-dim) !important;
        }
        @media (max-width: 480px) {
          .rfc-header { grid-template-columns: 1fr; }
          .rfc-header .right { text-align: left; }
          .signal-grid { grid-template-columns: 1fr; }
          .status-value { font-size: 24px; }
        }
      `}</style>

      {/* Top nav — standard-style: brand + spec link only */}
      <nav className="rfc-nav">
        <div className="rfc-nav-inner" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <span className="rfc-nav-brand">OpenOS · EDNA-1</span>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <button
              onClick={() => navigate("/live")}
              style={{
                background: "none",
                border: "1px solid var(--rfc-rule)",
                borderRadius: 6,
                padding: "4px 10px",
                fontFamily: "var(--rfc-mono)",
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.12em",
                color: "var(--rfc-ink)",
                cursor: "pointer",
                textTransform: "uppercase",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
              title="Live verified humans"
            >
              <span style={{ position: "relative", display: "inline-flex", width: 8, height: 8 }}>
                <span style={{ position: "absolute", inset: 0, borderRadius: "50%", background: "hsl(var(--bloom-pink))", opacity: 0.6, animation: "ping 1.5s cubic-bezier(0,0,0.2,1) infinite" }} />
                <span style={{ position: "relative", width: 8, height: 8, borderRadius: "50%", background: "hsl(var(--bloom-pink))" }} />
              </span>
              Live
            </button>
            <button
              onClick={() => navigate("/spec")}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontFamily: "var(--rfc-mono)",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.1em",
                color: "var(--rfc-ink)",
                cursor: "pointer",
                textTransform: "uppercase",
                textDecoration: "underline",
                textUnderlineOffset: 4,
              }}
              title="OpenOS Specification"
            >
              Spec
            </button>
            <button
              onClick={() => navigate("/verify-demo")}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                fontFamily: "var(--rfc-mono)",
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.1em",
                color: "var(--rfc-ink)",
                cursor: "pointer",
                textTransform: "uppercase",
                textDecoration: "underline",
                textUnderlineOffset: 4,
              }}
              title="Live integration demo"
            >
              Demo
            </button>
          </div>
        </div>
      </nav>

      <div className="rfc-page-inner">
        {/* RFC Header */}
        <div className="rfc-header">
          <div>
            <strong>OpenOS Protocol</strong><br />
            Sebastian Kläy · @sebklaey<br />
            Bern, Switzerland
          </div>
          <div className="right">
            EDNA-1 / EAL-1.0<br />
            April 2026<br />
            Status: Public Beta
          </div>
        </div>

        {/* Title */}
        <div className="rfc-title-block">
          <h1>OpenOS · EDNA Human Proof Protocol</h1>
          <p className="rfc-subtitle">Behavioral Kymatik · Zero-Knowledge Identity · On-Chain Anchoring</p>
        </div>

        {/* § 1 Abstract */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 1</div>
          <h2>Abstract</h2>
          <p>
            EDNA (Enhanced Detection &amp; Neural Analysis) proves human presence through behavioral signals
            collected entirely client-side. No data leaves your device. No account. No biometric database.
            Signals collapse into a Chladni resonance pattern — your unique behavioral fingerprint —
            anchored on Base blockchain via post-quantum signature.
          </p>
          <p>This application is the protocol itself. Interact normally. EDNA observes.</p>
        </section>

        {/* § 2 Live Status */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 2</div>
          <h2>Human Proof — Live Status</h2>

          {confidence < 1 && (
            <div style={{ marginBottom: 20 }}>
              <div className="field-label">Flick the ball · generate entropy</div>
              <div style={{ border: "1px solid var(--rfc-rule)", background: "var(--rfc-white)", overflow: "hidden", position: "relative" }}>
                <BilliardBall active={true} />
              </div>
            </div>
          )}

          <div className="btn-row" style={{ marginBottom: 20 }}>
            <button
              className="rfc-btn primary"
              onClick={handleShareHuman}
              disabled={confidence < 0.95}
              title={confidence < 0.95 ? `Reach 95% confidence to share (${Math.round(confidence * 100)}%)` : "Share on Farcaster"}
            >
              {confidence >= 0.95
                ? "◈ Share HUMAN badge on Farcaster"
                : `◈ Share unlocks at 95% (${Math.round(confidence * 100)}%)`}
            </button>
          </div>

          <div className={`status-panel ${status}`}>
            <div className="status-label">Confidence Score</div>
            <div className="status-value">{Math.round(confidence * 100)}%</div>
            <div className="status-class">{classification.toUpperCase().replace(/_/g, "_")}</div>
            <div className="status-hash">
              EDNA hash: <span>{ednaHash}</span><br />
              Signals active: <span>{activeSignalCount} / {ALL_SIGNALS.length}</span> ·
              Events: <span>{events}</span> ·
              Elapsed: <span>{Math.round(elapsed)}s</span>
            </div>
          </div>

          {/* Signal grid */}
          <div className="signal-grid">
            {ALL_SIGNALS.map((k) => {
              const v = signals[k];
              const p = v != null ? Math.round(v * 100) : 0;
              const cls = v == null ? "low" : p < 20 ? "low" : p < 50 ? "mid" : "";
              return (
                <div className="signal-cell" key={k}>
                  <span className="signal-name">{SIGNAL_LABELS[k]}</span>
                  <div className="signal-bar-wrap">
                    <div className={`signal-bar ${cls}`} style={{ width: `${p}%` }} />
                  </div>
                  <span className="signal-val">{v != null ? `${p}%` : "—"}</span>
                </div>
              );
            })}
          </div>

          {/* Chladni canvas */}
          <div className="chladni-wrap">
            <div className="chladni-label">Chladni Resonance · Behavioral Fingerprint</div>
            <canvas ref={canvasRef} className="chladni-canvas" />
          </div>

        </section>

        {/* § 3 Genesis Moment */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 3</div>
          <h2>Genesis Moment · Start your Signature Chain</h2>
          <p>
            Your first signature creates the genesis block of your identity. Once ignited, every interaction
            is signed and chained — building a tamper-proof, post-quantum proof of your humanity over time.
            No wallet required: your behavior IS your smart wallet.
          </p>

          <div className="status-panel" style={{ borderLeftColor: isRecognized ? "var(--rfc-human)" : "var(--rfc-uncertain)" }}>
            <div className="status-label">Chain Status</div>
            <div className="status-value" style={{ fontSize: 18 }}>
              {phase === "recognized" ? "✓ CHAIN ACTIVE" :
                phase === "anchoring" ? "⚡ ANCHORING…" :
                phase === "genesis-pending" || phase === "genesis-verified" ? "⚡ IGNITING…" :
                confidence >= 0.5 ? "READY FOR GENESIS" : "GATHERING ENTROPY"}
            </div>
            <div className="status-class">{displayId || "no identity yet"}</div>
          </div>

          <div className="btn-row">
            <button
              className="rfc-btn primary"
              onClick={handleGenesis}
              disabled={isRecognized || confidence < 0.3 || phase === "anchoring" || phase === "genesis-pending"}
            >
              {isRecognized ? "✓ Genesis Complete" : "⚡ Ignite Genesis Moment"}
            </button>
          </div>

          {/* Inline live signature chain */}
          <div style={{ marginTop: 24, border: "1px solid var(--rfc-rule)", background: "var(--rfc-white)", padding: 16 }}>
            <div className="field-label" style={{ marginBottom: 12 }}>Live Signature Chain</div>
            <LiveSignatureChain maxVisible={20} />
          </div>
        </section>

        {/* § 4 Anchor statement */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 4</div>
          <h2>On-Chain Anchor · Sign a Statement</h2>
          <p>
            Anchor any statement to the signature chain. The hash is cryptographically bound to your
            behavioral identity and stored on Base via the gasless relay. No gas fees. No login.
          </p>

          <label className="field-label">Statement</label>
          <textarea
            className="rfc-input"
            value={statement}
            onChange={(e) => setStatement(e.target.value)}
            placeholder="I am human. I sign this with my behavioral DNA…"
          />

          <div className="btn-row">
            <button
              className="rfc-btn primary"
              onClick={handleAnchor}
              disabled={anchorBusy || !isRecognized}
            >
              {anchorBusy ? "Anchoring…" : "Sign & Anchor"}
            </button>
          </div>

          <div className="anchor-log" dangerouslySetInnerHTML={{ __html: anchorLog }} />
        </section>

        {/* § 5 Notes */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 5</div>
          <h2>Protocol Notes</h2>
          <p><strong>Privacy guarantee.</strong> All signal collection runs in your browser's memory. No server receives raw behavioral data. The EDNA hash is deterministic from your pattern.</p>
          <p><strong>Signal corpus.</strong> 13 behavioral dimensions: timing distribution, entropy, autocorrelation, natural drift, path curvature, speed variation, scroll behavior, click duration, reading pauses, interaction map, corrections, typing bursts, event rate.</p>
          <p><strong>Chladni mapping.</strong> Signals are transformed into harmonic modes and evaluated as standing wave interference patterns — first described by Ernst Chladni (1787). Each human produces a unique nodal geometry.</p>
          <p><strong>Post-quantum anchor.</strong> CNSA 2.0 — SHA-512, AES-256-GCM, hash-based signatures. Submitted to Base via gasless relay.</p>
          <p style={{ marginTop: "1.5rem", textAlign: "center", fontFamily: "var(--font-mono, monospace)", fontSize: "0.75rem", color: "hsl(var(--muted-foreground))" }}>
            🌱 <strong style={{ color: "hsl(var(--bloom-cyan))" }}>Free Forever</strong> · No subscription · No payment ever
          </p>
        </section>

        {/* § 6 License */}
        <section className="rfc-section">
          <div className="rfc-section-num">§ 6</div>
          <h2>License &amp; Attribution</h2>
          <p>
            <strong>Dual-Licensing.</strong> The OpenOS SDKs (<code>verify-embed.js</code>, <code>edna-sdk.js</code>) and the
            Protocol Specification are released under <strong>Apache-2.0</strong> — free for any use (commercial + non-commercial),
            with an explicit patent grant. Plattformen können den Standard bedenkenlos einbauen.
            The OpenOS application, dashboard, edge functions and contracts remain under <strong>BSL-1.1</strong>.
            The "EDNA Seal" and associated branding must remain unmodified. Attribution requested: "Powered by OpenOS · openos.space".
          </p>
          <p>This PWA is a standalone client. Zero infrastructure. Zero telemetry. Zero trust required — verify the source.</p>
        </section>
      </div>

      <AppFooter />
    </div>
  );
}

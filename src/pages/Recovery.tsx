/**
 * Recovery Page — Recover EDNA ID Chain on a new device without the old one.
 * 
 * Works in BACKGROUND: Uses Web Worker-backed timers so flower generation
 * continues even when the app is minimized or the user is in another app.
 * The user just needs the app open (background tab is fine).
 * 
 * Process:
 * 1. User starts recovery, then can use other apps
 * 2. System generates 50+ Chladni flowers from cached EDNA signals
 * 3. Auto-submits to server when thresholds met (50 flowers + 15min)
 * 4. If 50+ flowers match at 98%+ confidence → identity recovered
 * 5. Notification shown when recovery succeeds
 * 
 * Rate limit: 3 attempts per device per 24 hours
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";
import { useEdna } from "@/hooks/useEdna";
import { useBackgroundInterval } from "@/hooks/useBackgroundTimer";
import { supabase } from "@/integrations/supabase/client";
import { resolveHardwareDNAProfile, setDeviceGenesisLock } from "@/lib/hardware-dna";
import type { ChladniFlower } from "@/lib/chladni-recognition";
import { generateAndSignFlower, hashFingerprint } from "@/lib/chladni-recognition";
import { loadWalletData } from "@/lib/smart-wallet";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { toast } from "@/hooks/use-toast";

const RECOVERY_MIN_FLOWERS = 50;
const RECOVERY_MIN_SECONDS = 900; // 15 min
const FLOWER_INTERVAL_MS = 6000; // generate every 6s

// Derive the expected identity hash from a wallet address (reverse lookup)
function deriveIdentityFromWallet(walletAddress: string): string | null {
  // We can't reverse keccak256, but we can search the chladni vault by wallet address
  // The wallet address helps narrow the server-side search
  return null; // Server will handle the lookup
}

export default function Recovery() {
  const edna = useEdna();
  const navigate = useNavigate();
  const verification = useGlobalVerification();
  
  const [phase, setPhase] = useState<"checking" | "ready" | "collecting" | "searching" | "found" | "failed" | "blocked">("checking");
  const [walletAddress, setWalletAddress] = useState("");
  const [deviceHash, setDeviceHash] = useState("");
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const flowersRef = useRef<ChladniFlower[]>([]);
  const [flowerCount, setFlowerCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState<{ identity_hash: string; matched_flowers: number; confidence: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const startTimeRef = useRef(0);
  const profileRef = useRef<Awaited<ReturnType<typeof resolveHardwareDNAProfile>> | null>(null);
  const submittedRef = useRef(false);
  const [isBackground, setIsBackground] = useState(false);

  // Cold wallet info
  const [myWalletAddress, setMyWalletAddress] = useState("");
  const [myIdentityHash, setMyIdentityHash] = useState("");
  const isLoggedIn = verification?.isRecognized;

  useEffect(() => {
    if (!isLoggedIn) return;
    const w = loadWalletData();
    if (w?.address) setMyWalletAddress(w.address);
    if (verification?.chain?.identityHash) setMyIdentityHash(verification.chain.identityHash);
  }, [isLoggedIn, verification?.chain?.identityHash]);

  function copyAddr() {
    if (!myWalletAddress) return;
    navigator.clipboard.writeText(myWalletAddress).then(() => {
      toast({ title: "Kopiert", description: "Wallet-Adresse kopiert" });
    });
  }

  function downloadColdWalletPDF() {
    if (!myWalletAddress) return;
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(myWalletAddress)}`;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!DOCTYPE html><html><head><title>OpenOS Cold Wallet</title>
      <style>
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@700&family=JetBrains+Mono&display=swap');
        body{margin:0;padding:40px;font-family:'JetBrains Mono',monospace;background:#fff;color:#0b0d11;text-align:center}
        h1{font-family:'Orbitron',sans-serif;font-size:22px;margin-bottom:4px}
        .sub{font-size:11px;color:#888;margin-bottom:30px}
        .qr{margin:20px auto}
        .addr{font-size:10px;word-break:break-all;background:#f5f5f5;padding:12px;border-radius:8px;margin:20px auto;max-width:400px}
        .id{font-size:9px;color:#999;margin-top:8px}
        .warn{font-size:9px;color:#c00;margin-top:24px;border:1px solid #c00;padding:8px;border-radius:6px;display:inline-block}
        .footer{font-size:8px;color:#aaa;margin-top:30px}
        @media print{body{padding:20px}.warn{color:#c00!important;border-color:#c00!important}}
      </style>
    </head><body>
      <h1>🔑 OpenOS Cold Wallet</h1>
      <p class="sub">CNSA 2.0 Secured · Print & Store Safely</p>
      <div class="qr"><img src="${qrUrl}" width="250" height="250" alt="QR"/></div>
      <div class="addr"><strong>Wallet Address</strong><br/><br/>${myWalletAddress}</div>
      ${myIdentityHash ? `<div class="id">EDNA Identity: ${myIdentityHash.slice(0, 16)}…${myIdentityHash.slice(-8)}</div>` : ""}
      <div class="warn">⚠️ Dieses Dokument sicher aufbewahren — es enthält deine Wallet-Adresse.<br/>Niemals online teilen oder fotografieren.</div>
      <div class="footer">OpenOS v0.1 · ${new Date().toISOString().slice(0, 10)} · Human Identity Protocol</div>
      <script>setTimeout(()=>window.print(),800)<\/script>
    </body></html>`);
    w.document.close();
  }

  // Track background state
  useEffect(() => {
    const onVisChange = () => setIsBackground(document.hidden);
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  // Step 1: Check rate limit
  useEffect(() => {
    (async () => {
      const profile = await resolveHardwareDNAProfile();
      profileRef.current = profile;
      setDeviceHash(profile.effectiveHash);

      const { data } = await supabase.functions.invoke("chladni-recovery", {
        body: { mode: "rate-check", device_hash: profile.effectiveHash },
      });

      if (data?.allowed) {
        setAttemptsRemaining(data.attempts_remaining);
        setPhase("ready");
      } else {
        setAttemptsRemaining(0);
        setPhase("blocked");
      }
    })();
  }, []);

  // Start collecting
  const startRecovery = useCallback(() => {
    setPhase("collecting");
    flowersRef.current = [];
    setFlowerCount(0);
    setElapsedSec(0);
    startTimeRef.current = Date.now();
    submittedRef.current = false;
  }, []);

  // ── BACKGROUND-SAFE TIMER: Elapsed seconds counter ──
  // Uses Web Worker so it keeps ticking even when app is minimized
  useBackgroundInterval(() => {
    if (startTimeRef.current > 0) {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }
  }, 1000, phase === "collecting", "recovery-timer");

  // ── BACKGROUND-SAFE FLOWER GENERATION ──
  // Web Worker timer ensures flowers are generated even in background
  // EDNA signals are cached in the proof ref, so they're available even when minimized
  useBackgroundInterval(() => {
    if (!edna.proof?.signals) return;
    const signals = edna.proof.signals as unknown as Record<string, number>;
    const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
    
    generateAndSignFlower(signals, edna.proof.events || 0, elapsed).then(flower => {
      const existing = flowersRef.current;
      if (existing.some(f => f.id === flower.id)) return;
      flowersRef.current = [...existing, flower];
      setFlowerCount(flowersRef.current.length);
    }).catch(() => {});
  }, FLOWER_INTERVAL_MS, phase === "collecting", "recovery-flowers");

  // ── AUTO-SUBMIT: When both thresholds met, submit automatically ──
  // This is key for background operation — user doesn't need to click
  useEffect(() => {
    if (phase !== "collecting") return;
    if (submittedRef.current) return;
    if (flowerCount < RECOVERY_MIN_FLOWERS) return;
    if (elapsedSec < RECOVERY_MIN_SECONDS) return;
    
    submittedRef.current = true;
    submitRecovery();
  }, [phase, flowerCount, elapsedSec]);

  // Submit recovery search
  const submitRecovery = useCallback(async () => {
    const flowers = flowersRef.current;
    if (flowers.length < RECOVERY_MIN_FLOWERS) return;
    const duration = Math.floor((Date.now() - startTimeRef.current) / 1000);

    setPhase("searching");

    try {
      // Hash all fingerprints client-side — only hashes leave the device
      const recoveryHashes = await Promise.all(
        flowers.map(f => hashFingerprint(f.fingerprint))
      );

      const { data, error } = await supabase.functions.invoke("chladni-recovery", {
        body: {
          mode: "search",
          device_hash: deviceHash,
          wallet_address: walletAddress || undefined,
          duration_seconds: duration,
          recovery_hashes: recoveryHashes,
        },
      });

      if (error) throw error;

      if (data?.found) {
        setResult(data);
        setPhase("found");

        // Restore identity on this device
        const profile = profileRef.current;
        if (profile) {
          setDeviceGenesisLock(data.identity_hash, profile.effectiveHash, profile.canonicalHash, profile.legacyHashes);
          const { scopedSet } = await import("@/lib/scoped-storage");
          scopedSet("openos_identity_hash", data.identity_hash);
        }

        // Try browser notification for background users
        try {
          if (Notification.permission === "granted") {
            new Notification("OpenOS Recovery", {
              body: "Deine EDNA-Identität wurde wiederhergestellt!",
              icon: "/placeholder.svg",
            });
          }
        } catch {}
      } else {
        setErrorMsg(
          `${data?.best_match || 0} of ${RECOVERY_MIN_FLOWERS} flowers matched (${((data?.best_confidence || 0) * 100).toFixed(1)}% confidence). ` +
          `Try again — play longer and more naturally.`
        );
        setPhase("failed");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || String(err));
      setPhase("failed");
    }
  }, [deviceHash]);

  // Request notification permission when collecting starts
  useEffect(() => {
    if (phase === "collecting" && "Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, [phase]);

  const canSubmit = flowerCount >= RECOVERY_MIN_FLOWERS && elapsedSec >= RECOVERY_MIN_SECONDS;
  const progressFlowers = Math.min(100, (flowerCount / RECOVERY_MIN_FLOWERS) * 100);
  const progressTime = Math.min(100, (elapsedSec / RECOVERY_MIN_SECONDS) * 100);
  const minutesLeft = Math.max(0, Math.ceil((RECOVERY_MIN_SECONDS - elapsedSec) / 60));

  return (
    <PageLayout title="Recovery" maxWidth="max-w-lg">
      <div className="flex items-center justify-center min-h-[70vh]">
        <div className="w-full space-y-5">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="text-4xl">🔑</div>
            <h1 className="font-orbitron text-xl font-bold text-foreground">
              {phase === "checking" ? "Checking Device…" :
               phase === "blocked" ? "Recovery Blocked" :
               phase === "ready" ? "EDNA Recovery" :
               phase === "collecting" ? "Behavioral Scan Running…" :
               phase === "searching" ? "Searching Identity…" :
               phase === "found" ? "Identity Found!" :
               "Recovery Failed"}
            </h1>
            <p className="text-xs text-muted-foreground font-mono">
              {phase === "ready" && "Restore your EDNA identity on a new device — without the old device."}
              {phase === "blocked" && "Max. 3 attempts per 24h reached. Try again tomorrow."}
              {phase === "collecting" && (isBackground 
                ? "Recovery continues in background…"
                : "Play with the ball — you can also minimize the app.")}
              {phase === "searching" && "Your flowers are being matched against all stored identities…"}
              {phase === "found" && "Your identity has been successfully restored!"}
            </p>
          </div>

          {/* Billiard Ball — active during collection */}
          {(phase === "collecting" || phase === "ready") && (
            <BilliardBall active={phase === "collecting"} />
          )}

          {/* Ready: Start button */}
          {phase === "ready" && (
              <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
              {/* Wallet Address Input */}
              <div className="space-y-2">
                <label className="text-xs font-mono text-muted-foreground">Wallet Address (optional — speeds up search)</label>
                <input
                  type="text"
                  placeholder="0x…"
                  value={walletAddress}
                  onChange={e => setWalletAddress(e.target.value)}
                  className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-xs font-mono text-foreground placeholder:text-muted-foreground/50"
                />
              </div>
              <div className="space-y-2 text-xs font-mono text-muted-foreground">
                <p>⏱ Minimum <strong className="text-foreground">15 minutes</strong> observation time</p>
                <p>🌸 At least <strong className="text-foreground">50 Chladni flowers</strong> must match</p>
                <p>🔒 <strong className="text-foreground">98%</strong> confidence required</p>
                <p>📊 <strong className="text-foreground">{attemptsRemaining}</strong> attempts remaining today</p>
                <p className="text-primary">📱 <strong>Works in background</strong> — minimizing app is OK</p>
              </div>
              <button
                onClick={startRecovery}
                className="w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Start Recovery →
              </button>
            </div>
          )}

          {/* Collecting: Progress */}
          {phase === "collecting" && (
            <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
              {/* Background indicator */}
              {isBackground && (
                <div className="flex items-center gap-2 text-[10px] font-mono text-primary animate-pulse">
                  <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                  Recovery continues in background
                </div>
              )}

              {/* Time progress */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-muted-foreground uppercase">
                   <span>⏱ Time: {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, "0")} / 15:00</span>
                  <span>{minutesLeft > 0 ? `${minutesLeft} min left` : "✓"}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{
                    width: `${progressTime}%`,
                    background: progressTime >= 100 ? "hsl(140, 70%, 45%)" : "hsl(var(--primary))",
                  }} />
                </div>
              </div>

              {/* Flower progress */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-muted-foreground uppercase">
                  <span>🌸 Flowers: {flowerCount} / {RECOVERY_MIN_FLOWERS}</span>
                  <span>{progressFlowers >= 100 ? "✓" : `${Math.round(progressFlowers)}%`}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{
                    width: `${progressFlowers}%`,
                    background: progressFlowers >= 100 ? "hsl(140, 70%, 45%)" : "hsl(45, 70%, 50%)",
                  }} />
                </div>
              </div>

              {/* EDNA stats */}
              <div className="grid grid-cols-3 gap-2 text-[9px] font-mono text-muted-foreground">
                <span>EDNA {((edna.waldoCertainty || 0) * 100).toFixed(0)}%</span>
                <span>Events {edna.proof?.events || 0}</span>
                <span>Signals {edna.requirements?.activeCount || 0}/7</span>
              </div>

              {/* Auto-submit info */}
              <div className="text-[9px] font-mono text-center" style={{ color: canSubmit ? "hsl(140, 70%, 45%)" : "hsl(var(--muted-foreground))" }}>
                {canSubmit 
                  ? "✓ Thresholds reached — auto-recovery starting…"
                  : `⏳ Auto-recovery at ${RECOVERY_MIN_FLOWERS} flowers + 15 min (you can minimize the app)`}
              </div>

              {/* Manual submit fallback */}
              {canSubmit && !submittedRef.current && (
                <button
                  onClick={submitRecovery}
                  className="w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  🔍 Start manually now
                </button>
              )}
            </div>
          )}

          {/* Searching */}
          {phase === "searching" && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))" }}>
              <div className="text-3xl animate-spin">🌸</div>
              <p className="text-xs font-mono text-muted-foreground animate-pulse">
                {flowerCount} flowers being matched against all identities…
              </p>
            </div>
          )}

          {/* Found! */}
          {phase === "found" && result && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))", borderColor: "hsl(140, 70%, 45% / 0.3)" }}>
              <div className="text-4xl">✦</div>
              <p className="text-sm font-mono font-bold" style={{ color: "hsl(140, 70%, 45%)" }}>
                Identity Restored!
              </p>
              <p className="text-xs font-mono text-muted-foreground">
                {result.matched_flowers} flowers matched • {(result.confidence * 100).toFixed(1)}% confidence
              </p>
              <p className="text-[10px] font-mono text-primary break-all">
                {result.identity_hash}
              </p>
              <button
                onClick={() => { window.location.href = "/dashboard"; }}
                className="w-full py-3 rounded-lg font-mono text-sm font-bold border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground transition-all"
              >
                Go to Dashboard →
              </button>
            </div>
          )}

          {/* Failed */}
          {phase === "failed" && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))", borderColor: "hsl(0, 70%, 50% / 0.3)" }}>
              <div className="text-3xl">✗</div>
              <p className="text-xs font-mono" style={{ color: "hsl(0, 70%, 50%)" }}>{errorMsg}</p>
              <button
                onClick={() => { submittedRef.current = false; setPhase("ready"); }}
                className="px-6 py-2 rounded-lg font-mono text-xs border border-border/60 text-foreground hover:bg-primary hover:text-primary-foreground transition-all"
              >
                Try again
              </button>
            </div>
          )}

          {/* Cold Wallet Card — only when logged in */}
          {isLoggedIn && myWalletAddress && (
            <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
              <div className="text-center space-y-1">
                <div className="text-2xl">🧊</div>
                <h2 className="font-orbitron text-sm font-bold text-foreground">Cold Wallet Backup</h2>
                <p className="text-[10px] text-muted-foreground font-mono">Drucke deine Wallet-Adresse als QR-Code aus — falls dein Gerät verloren geht.</p>
              </div>

              {/* Address display + copy */}
              <div className="space-y-2">
                <label className="text-[9px] font-mono text-muted-foreground uppercase">Deine Wallet-Adresse</label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 rounded-lg border border-border/60 bg-background px-3 py-2 text-[10px] font-mono text-foreground break-all select-all">
                    {myWalletAddress}
                  </div>
                  <button
                    onClick={copyAddr}
                    className="shrink-0 px-3 py-2 rounded-lg border border-border/60 text-xs font-mono hover:bg-secondary/60 transition-colors"
                    title="Kopieren"
                  >
                    📋
                  </button>
                </div>
              </div>

              {/* QR Preview */}
              <div className="flex justify-center">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(myWalletAddress)}`}
                  alt="Wallet QR Code"
                  className="rounded-lg border border-border/40"
                  width={140}
                  height={140}
                />
              </div>

              {/* Download PDF */}
              <button
                onClick={downloadColdWalletPDF}
                className="w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
              >
                📄 Cold Wallet PDF drucken
              </button>
            </div>
          )}

          {/* Info */}
          <p className="text-[9px] text-center text-muted-foreground font-mono leading-relaxed">
            Recovery works in background — minimizing the app is OK.<br />
            Web Workers keep flower generation running even in inactive tabs.<br />
            Your behavior IS your key — no password, no seed, no old device.
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

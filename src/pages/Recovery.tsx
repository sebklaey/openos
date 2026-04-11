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

const RECOVERY_MIN_FLOWERS = 50;
const RECOVERY_MIN_SECONDS = 900; // 15 min
const FLOWER_INTERVAL_MS = 6000; // generate every 6s

export default function Recovery() {
  const edna = useEdna();
  const navigate = useNavigate();
  
  const [phase, setPhase] = useState<"checking" | "ready" | "collecting" | "searching" | "found" | "failed" | "blocked">("checking");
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
          localStorage.setItem("openos_identity_hash", data.identity_hash);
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
          `${data?.best_match || 0} von ${RECOVERY_MIN_FLOWERS} Blumen matched (${((data?.best_confidence || 0) * 100).toFixed(1)}% Konfidenz). ` +
          `Versuche es erneut — spiele länger und natürlicher.`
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
              {phase === "checking" ? "Prüfe Gerät…" :
               phase === "blocked" ? "Recovery gesperrt" :
               phase === "ready" ? "EDNA Recovery" :
               phase === "collecting" ? "Verhaltens-Scan läuft…" :
               phase === "searching" ? "Suche Identität…" :
               phase === "found" ? "Identität gefunden!" :
               "Recovery fehlgeschlagen"}
            </h1>
            <p className="text-xs text-muted-foreground font-mono">
              {phase === "ready" && "Stelle deine EDNA-Identität auf einem neuen Gerät wieder her — ohne das alte Gerät."}
              {phase === "blocked" && "Max. 3 Versuche pro 24h erreicht. Versuche es morgen erneut."}
              {phase === "collecting" && (isBackground 
                ? "Recovery läuft im Hintergrund weiter…"
                : "Spiele mit dem Ball — du kannst die App auch minimieren.")}
              {phase === "searching" && "Deine Blumen werden gegen alle gespeicherten Identitäten abgeglichen…"}
              {phase === "found" && "Deine Identität wurde erfolgreich wiederhergestellt!"}
            </p>
          </div>

          {/* Billiard Ball — active during collection */}
          {(phase === "collecting" || phase === "ready") && (
            <BilliardBall active={phase === "collecting"} />
          )}

          {/* Ready: Start button */}
          {phase === "ready" && (
            <div className="rounded-2xl border border-border/60 p-5 space-y-4" style={{ background: "hsl(var(--card))" }}>
              <div className="space-y-2 text-xs font-mono text-muted-foreground">
                <p>⏱ Mindestens <strong className="text-foreground">15 Minuten</strong> Beobachtungszeit</p>
                <p>🌸 Mindestens <strong className="text-foreground">50 Chladni-Blumen</strong> müssen übereinstimmen</p>
                <p>🔒 <strong className="text-foreground">98%</strong> Konfidenz erforderlich</p>
                <p>📊 <strong className="text-foreground">{attemptsRemaining}</strong> Versuche heute verbleibend</p>
                <p className="text-primary">📱 <strong>Funktioniert im Hintergrund</strong> — App minimieren ist OK</p>
              </div>
              <button
                onClick={startRecovery}
                className="w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Recovery starten →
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
                  Recovery läuft im Hintergrund weiter
                </div>
              )}

              {/* Time progress */}
              <div className="space-y-1">
                <div className="flex justify-between text-[9px] font-mono text-muted-foreground uppercase">
                  <span>⏱ Zeit: {Math.floor(elapsedSec / 60)}:{String(elapsedSec % 60).padStart(2, "0")} / 15:00</span>
                  <span>{minutesLeft > 0 ? `noch ${minutesLeft} Min` : "✓"}</span>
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
                  <span>🌸 Blumen: {flowerCount} / {RECOVERY_MIN_FLOWERS}</span>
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
                <span>Signale {edna.requirements?.activeCount || 0}/7</span>
              </div>

              {/* Auto-submit info */}
              <div className="text-[9px] font-mono text-center" style={{ color: canSubmit ? "hsl(140, 70%, 45%)" : "hsl(var(--muted-foreground))" }}>
                {canSubmit 
                  ? "✓ Schwellenwerte erreicht — Recovery wird automatisch gestartet…"
                  : `⏳ Auto-Recovery bei ${RECOVERY_MIN_FLOWERS} Blumen + 15 Min (du kannst die App minimieren)`}
              </div>

              {/* Manual submit fallback */}
              {canSubmit && !submittedRef.current && (
                <button
                  onClick={submitRecovery}
                  className="w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  🔍 Jetzt manuell starten
                </button>
              )}
            </div>
          )}

          {/* Searching */}
          {phase === "searching" && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))" }}>
              <div className="text-3xl animate-spin">🌸</div>
              <p className="text-xs font-mono text-muted-foreground animate-pulse">
                {flowerCount} Blumen werden gegen alle Identitäten abgeglichen…
              </p>
            </div>
          )}

          {/* Found! */}
          {phase === "found" && result && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))", borderColor: "hsl(140, 70%, 45% / 0.3)" }}>
              <div className="text-4xl">✦</div>
              <p className="text-sm font-mono font-bold" style={{ color: "hsl(140, 70%, 45%)" }}>
                Identität wiederhergestellt!
              </p>
              <p className="text-xs font-mono text-muted-foreground">
                {result.matched_flowers} Blumen matched • {(result.confidence * 100).toFixed(1)}% Konfidenz
              </p>
              <p className="text-[10px] font-mono text-primary break-all">
                {result.identity_hash}
              </p>
              <button
                onClick={() => { window.location.href = "/login"; }}
                className="w-full py-3 rounded-lg font-mono text-sm font-bold border border-primary/30 text-primary hover:bg-primary hover:text-primary-foreground transition-all"
              >
                Zum Login →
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
                Erneut versuchen
              </button>
            </div>
          )}

          {/* Info */}
          <p className="text-[9px] text-center text-muted-foreground font-mono leading-relaxed">
            Recovery funktioniert im Hintergrund — App minimieren ist OK.<br />
            Web Worker halten die Blumen-Generierung auch bei inaktivem Tab am Laufen.<br />
            Dein Verhalten IST dein Schlüssel — kein Passwort, kein Seed, kein altes Gerät.
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

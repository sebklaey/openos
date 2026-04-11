/**
 * Recovery Page — Recover EDNA ID Chain on a new device without the old one.
 * 
 * Process:
 * 1. User plays with billiard ball for 15+ minutes
 * 2. System generates 50+ Chladni flowers from behavior
 * 3. Flowers are sent to server to search ALL stored vaults
 * 4. If 50+ flowers match at 98%+ confidence → identity recovered
 * 5. New device auto-paired to recovered identity
 * 
 * Rate limit: 3 attempts per device per 24 hours
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";
import { useEdna } from "@/hooks/useEdna";
import { supabase } from "@/integrations/supabase/client";
import { resolveHardwareDNAProfile, setDeviceGenesisLock } from "@/lib/hardware-dna";
import type { ChladniFlower } from "@/lib/chladni-recognition";
import { generateAndSignFlower } from "@/lib/chladni-recognition";

const RECOVERY_MIN_FLOWERS = 50;
const RECOVERY_MIN_SECONDS = 900; // 15 min
const FLOWER_INTERVAL_MS = 6000; // generate every 6s

export default function Recovery() {
  const edna = useEdna();
  const navigate = useNavigate();
  
  const [phase, setPhase] = useState<"checking" | "ready" | "collecting" | "searching" | "found" | "failed" | "blocked">("checking");
  const [deviceHash, setDeviceHash] = useState("");
  const [attemptsRemaining, setAttemptsRemaining] = useState(3);
  const [flowers, setFlowers] = useState<ChladniFlower[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [result, setResult] = useState<{ identity_hash: string; matched_flowers: number; confidence: number } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const startTimeRef = useRef(0);
  const flowerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const profileRef = useRef<Awaited<ReturnType<typeof resolveHardwareDNAProfile>> | null>(null);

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
    setFlowers([]);
    setElapsedSec(0);
    startTimeRef.current = Date.now();

    // Timer
    timerRef.current = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
  }, []);

  // Generate flowers periodically
  useEffect(() => {
    if (phase !== "collecting") return;

    flowerIntervalRef.current = setInterval(async () => {
      if (!edna.proof?.signals) return;
      const signals = edna.proof.signals as unknown as Record<string, number>;
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
      const flower = await generateAndSignFlower(signals, edna.proof.events || 0, elapsed);
      setFlowers(prev => {
        // Deduplicate
        if (prev.some(f => f.id === flower.id)) return prev;
        return [...prev, flower];
      });
    }, FLOWER_INTERVAL_MS);

    return () => {
      if (flowerIntervalRef.current) clearInterval(flowerIntervalRef.current);
    };
  }, [phase, edna.proof]);

  // Submit recovery search
  const submitRecovery = useCallback(async () => {
    if (flowers.length < RECOVERY_MIN_FLOWERS) return;
    const duration = Math.floor((Date.now() - startTimeRef.current) / 1000);
    if (duration < RECOVERY_MIN_SECONDS) return;

    setPhase("searching");
    if (timerRef.current) clearInterval(timerRef.current);
    if (flowerIntervalRef.current) clearInterval(flowerIntervalRef.current);

    try {
      const { data, error } = await supabase.functions.invoke("chladni-recovery", {
        body: {
          mode: "search",
          device_hash: deviceHash,
          duration_seconds: duration,
          flowers: flowers.map(f => ({
            id: f.id,
            fingerprint: f.fingerprint,
            modes: f.modes,
            signature: f.signature,
          })),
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
  }, [flowers, deviceHash]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (flowerIntervalRef.current) clearInterval(flowerIntervalRef.current);
    };
  }, []);

  const canSubmit = flowers.length >= RECOVERY_MIN_FLOWERS && elapsedSec >= RECOVERY_MIN_SECONDS;
  const progressFlowers = Math.min(100, (flowers.length / RECOVERY_MIN_FLOWERS) * 100);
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
              {phase === "collecting" && "Spiele mit dem Ball — das System sammelt deine Verhaltens-Blumen."}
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
                  <span>🌸 Blumen: {flowers.length} / {RECOVERY_MIN_FLOWERS}</span>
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

              {/* Submit button */}
              <button
                onClick={submitRecovery}
                disabled={!canSubmit}
                className={`w-full py-3 rounded-lg font-mono text-sm font-bold transition-all border ${
                  canSubmit
                    ? "border-green-500/50 text-green-400 hover:bg-green-500 hover:text-white"
                    : "border-border/30 text-muted-foreground cursor-not-allowed opacity-50"
                }`}
              >
                {canSubmit ? "🔍 Recovery jetzt starten" : `Warte… (${flowers.length}/${RECOVERY_MIN_FLOWERS} Blumen, ${minutesLeft} Min verbleibend)`}
              </button>
            </div>
          )}

          {/* Searching */}
          {phase === "searching" && (
            <div className="rounded-2xl border border-border/60 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))" }}>
              <div className="text-3xl animate-spin">🌸</div>
              <p className="text-xs font-mono text-muted-foreground animate-pulse">
                {flowers.length} Blumen werden gegen alle Identitäten abgeglichen…
              </p>
            </div>
          )}

          {/* Found! */}
          {phase === "found" && result && (
            <div className="rounded-2xl border border-green-500/30 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))" }}>
              <div className="text-4xl">✦</div>
              <p className="text-sm font-mono font-bold text-green-400">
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
            <div className="rounded-2xl border border-red-500/30 p-5 text-center space-y-3" style={{ background: "hsl(var(--card))" }}>
              <div className="text-3xl">✗</div>
              <p className="text-xs font-mono text-red-400">{errorMsg}</p>
              <button
                onClick={() => setPhase("ready")}
                className="px-6 py-2 rounded-lg font-mono text-xs border border-border/60 text-foreground hover:bg-primary hover:text-primary-foreground transition-all"
              >
                Erneut versuchen
              </button>
            </div>
          )}

          {/* Info */}
          <p className="text-[9px] text-center text-muted-foreground font-mono leading-relaxed">
            Recovery funktioniert ohne Passwort, Seed-Phrase oder altes Gerät.<br />
            Dein Verhalten IST dein Schlüssel — 50+ Chladni-Blumen beweisen deine Identität.
          </p>
        </div>
      </div>
    </PageLayout>
  );
}

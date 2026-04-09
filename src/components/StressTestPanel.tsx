/**
 * StressTestPanel — Weekly Cold-Start Precision Recognition Tests
 * 
 * 20 random checks distributed throughout the day, 1x per week.
 * System starts at ZERO, must recognize ALL vectors in <2 seconds.
 * Errors are analyzed and accuracy patterns improved.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { autoSign } from "@/lib/auto-sign";

interface Props {
  identityHash: string;
  ednaInstance: EDNAInstance | null;
  modes: EDNAMode[];
}

interface TestResult {
  testNumber: number;
  passed: boolean;
  recognitionTimeMs: number;
  edna: { matched: boolean; similarity: number };
  chladni: { matched: boolean; similarity: number };
  psycho: { matched: boolean; similarity: number };
  overallAccuracy: number;
}

interface WeekSummary {
  testsCompleted: number;
  testsPassed: number;
  averageRecognitionMs: number;
  bestRecognitionMs: number;
  overallAccuracy: number;
  ednaAccuracy: number;
  chladniAccuracy: number;
  psychoAccuracy: number;
  patternImprovements: string[];
  proofHash: string | null;
}

const TESTS_PER_DAY = 20;
const STORE_KEY = "openos-stress-test-schedule";

function getWeekStart(): string {
  const now = new Date();
  const d = now.getDay();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (d === 0 ? 6 : d - 1));
  monday.setHours(0, 0, 0, 0);
  return monday.toISOString().slice(0, 10);
}

function getSchedule(): { weekStart: string; completedTests: number; nextTestTime: number } {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s.weekStart === getWeekStart()) return s;
    }
  } catch {}
  // New week — generate schedule
  return { weekStart: getWeekStart(), completedTests: 0, nextTestTime: Date.now() + randomDelay() };
}

function saveSchedule(s: { weekStart: string; completedTests: number; nextTestTime: number }) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch {}
}

// Random delay between tests: 3-15 minutes (distributed over ~5 hours for 20 tests)
function randomDelay(): number {
  return (180 + Math.random() * 720) * 1000; // 3-15 min in ms
}

export default function StressTestPanel({ identityHash, ednaInstance, modes }: Props) {
  const [weekSummary, setWeekSummary] = useState<WeekSummary | null>(null);
  const [lastResult, setLastResult] = useState<TestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [schedule, setSchedule] = useState(getSchedule);
  const [countdown, setCountdown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const testRunningRef = useRef(false);

  // Load week summary
  useEffect(() => {
    if (!identityHash) return;
    const loadSummary = async () => {
      const { data } = await supabase
        .from("stress_test_weeks" as any)
        .select("*")
        .eq("identity_hash", identityHash)
        .eq("week_start", getWeekStart())
        .single();
      if (data) {
        const d = data as any;
        setWeekSummary({
          testsCompleted: d.tests_completed,
          testsPassed: d.tests_passed,
          averageRecognitionMs: d.average_recognition_ms,
          bestRecognitionMs: d.best_recognition_ms,
          overallAccuracy: d.overall_accuracy,
          ednaAccuracy: d.edna_accuracy,
          chladniAccuracy: d.chladni_accuracy,
          psychoAccuracy: d.psycho_accuracy,
          patternImprovements: d.pattern_improvements || [],
          proofHash: d.proof_hash,
        });
      }
    };
    loadSummary();
  }, [identityHash, lastResult]);

  // Auto-schedule background tests
  useEffect(() => {
    timerRef.current = setInterval(() => {
      const s = getSchedule();
      const remaining = Math.max(0, s.nextTestTime - Date.now());
      setCountdown(Math.ceil(remaining / 1000));

      if (remaining <= 0 && s.completedTests < TESTS_PER_DAY && !testRunningRef.current) {
        runTest(s.completedTests + 1);
      }
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [identityHash, ednaInstance]);

  const runTest = useCallback(async (testNumber: number) => {
    if (!ednaInstance || !identityHash || testRunningRef.current) return;
    testRunningRef.current = true;
    setTesting(true);

    try {
      // ── Cold-Start Capture ──
      // Get fresh vectors RIGHT NOW — simulating a fresh start
      const captureStart = performance.now();
      const freshProof = ednaInstance.getHumanProof();
      const captureTime = performance.now() - captureStart;

      // Extract fresh EDNA vector
      const signals = freshProof.signals || {};
      const KEYS = ["timingDistribution", "timingEntropy", "autocorrelation", "naturalDrift",
        "pathCurvature", "speedVariation", "scrollBehavior", "clickDuration",
        "readingPauses", "interactionMap", "corrections", "typingBursts", "eventRate"];
      const WEIGHTS: Record<string, number> = {
        timingDistribution: 3, timingEntropy: 3, autocorrelation: 2.5, naturalDrift: 2.5,
        corrections: 2.5, typingBursts: 2.5, eventRate: 2, speedVariation: 2,
        scrollBehavior: 1.5, readingPauses: 1.5, pathCurvature: 1, clickDuration: 1, interactionMap: 0.8,
      };
      const freshVector = KEYS.map(k => {
        const v = (signals as any)[k];
        return (typeof v === "number" ? v : 0) * (WEIGHTS[k] || 1);
      });

      // Chladni modes from current state
      const freshModes = modes || [];

      const { data, error } = await supabase.functions.invoke("stress-test", {
        body: {
          identity_hash: identityHash,
          test_number: testNumber,
          fresh_edna_vector: freshVector,
          fresh_chladni_modes: freshModes,
          capture_time_ms: captureTime,
        },
      });

      if (!error && data) {
        setLastResult({
          testNumber: data.test_number,
          passed: data.passed,
          recognitionTimeMs: data.recognition_time_ms,
          edna: data.edna,
          chladni: data.chladni,
          psycho: data.psycho,
          overallAccuracy: data.overall_accuracy,
        });
        autoSign("stress-test", identityHash, {
          testNumber: data.test_number, passed: data.passed,
          accuracy: data.overall_accuracy, ms: data.recognition_time_ms,
        });
      }

      // Update schedule
      const s = getSchedule();
      s.completedTests = testNumber;
      s.nextTestTime = Date.now() + randomDelay();
      saveSchedule(s);
      setSchedule(s);

    } catch (err) {
      console.warn("[StressTest] Error:", err);
    } finally {
      setTesting(false);
      testRunningRef.current = false;
    }
  }, [ednaInstance, identityHash, modes]);

  const completed = schedule.completedTests;
  const isWeekDone = completed >= TESTS_PER_DAY;

  return (
    <div className="rounded-2xl border border-border/40 p-4 bg-card/30 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <span className="text-base">⚡</span>
            Stress-Test
          </h3>
          <p className="text-[10px] text-muted-foreground mt-0.5">
            Cold-Start Precision · 20 Tests/Woche · &lt;2s 100% Erkennung
          </p>
        </div>
        {testing && (
          <div className="flex items-center gap-1.5 text-[10px] text-primary">
            <div className="w-2.5 h-2.5 rounded-full border border-primary border-t-transparent animate-spin" />
            Test läuft…
          </div>
        )}
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[9px] text-muted-foreground">
          <span>{completed}/{TESTS_PER_DAY} Tests diese Woche</span>
          {!isWeekDone && countdown > 0 && (
            <span>Nächster in {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, "0")}</span>
          )}
          {isWeekDone && <span className="text-accent">✓ Woche abgeschlossen</span>}
        </div>
        <div className="h-1.5 rounded-full bg-secondary/50 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${(completed / TESTS_PER_DAY) * 100}%`,
              backgroundColor: isWeekDone ? "hsl(var(--accent))" : "hsl(var(--primary))",
            }}
          />
        </div>
      </div>

      {/* Last test result */}
      {lastResult && (
        <div className={`rounded-xl p-3 border text-[10px] ${
          lastResult.passed
            ? "border-accent/30 bg-accent/5"
            : "border-destructive/30 bg-destructive/5"
        }`}>
          <div className="flex items-center justify-between mb-2">
            <span className="font-semibold">
              Test #{lastResult.testNumber}: {lastResult.passed ? "✓ BESTANDEN" : "✗ FEHLGESCHLAGEN"}
            </span>
            <span className="font-mono text-muted-foreground">
              {lastResult.recognitionTimeMs.toFixed(0)}ms
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "EDNA", ...lastResult.edna },
              { label: "Chladni", ...lastResult.chladni },
              { label: "Psycho", ...lastResult.psycho },
            ].map(t => (
              <div key={t.label} className="text-center">
                <div className={`font-mono text-xs ${t.matched ? "text-accent" : "text-destructive"}`}>
                  {(t.similarity * 100).toFixed(0)}%
                </div>
                <div className="text-[8px] text-muted-foreground">{t.label}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Week summary */}
      {weekSummary && weekSummary.testsCompleted > 0 && (
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: "Bestanden", value: `${weekSummary.testsPassed}/${weekSummary.testsCompleted}`, accent: weekSummary.testsPassed === weekSummary.testsCompleted },
              { label: "Ø Zeit", value: `${weekSummary.averageRecognitionMs.toFixed(0)}ms`, accent: weekSummary.averageRecognitionMs < 1000 },
              { label: "Genauigkeit", value: `${(weekSummary.overallAccuracy * 100).toFixed(0)}%`, accent: weekSummary.overallAccuracy >= 0.95 },
              { label: "Best", value: `${weekSummary.bestRecognitionMs.toFixed(0)}ms`, accent: weekSummary.bestRecognitionMs < 500 },
            ].map(s => (
              <div key={s.label} className="rounded-lg bg-secondary/20 border border-border/20 p-2 text-center">
                <div className={`font-mono text-xs font-semibold ${s.accent ? "text-accent" : "text-foreground/70"}`}>
                  {s.value}
                </div>
                <div className="text-[8px] text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>

          {/* 3-track accuracy */}
          <div className="space-y-1">
            {[
              { label: "EDNA", value: weekSummary.ednaAccuracy },
              { label: "Chladni", value: weekSummary.chladniAccuracy },
              { label: "ePsycho", value: weekSummary.psychoAccuracy },
            ].map(t => (
              <div key={t.label} className="flex items-center gap-2">
                <span className="text-[9px] text-muted-foreground w-12">{t.label}</span>
                <div className="flex-1 h-1 rounded-full bg-secondary/40 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${t.value * 100}%`,
                      backgroundColor: t.value >= 0.95 ? "hsl(var(--accent))" : t.value >= 0.85 ? "hsl(var(--primary))" : "hsl(var(--destructive))",
                    }}
                  />
                </div>
                <span className="text-[9px] font-mono text-muted-foreground w-8 text-right">
                  {(t.value * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>

          {/* Pattern improvements */}
          {weekSummary.patternImprovements.length > 0 && (
            <div className="rounded-lg bg-destructive/5 border border-destructive/20 p-2">
              <div className="text-[9px] font-semibold text-destructive mb-1">Verbesserungsbedarf:</div>
              {weekSummary.patternImprovements.map((imp, i) => (
                <div key={i} className="text-[9px] text-destructive/70">• {imp}</div>
              ))}
            </div>
          )}

          {weekSummary.proofHash && (
            <div className="text-[8px] font-mono text-muted-foreground/50 text-right">
              Proof: {weekSummary.proofHash.slice(0, 14)}…
            </div>
          )}
        </div>
      )}

      {/* Manual test button */}
      {!isWeekDone && !testing && (
        <button
          onClick={() => runTest(completed + 1)}
          className="w-full text-[10px] py-2 rounded-xl border border-primary/30 text-primary hover:bg-primary/10 transition-all"
        >
          Test #{completed + 1} manuell starten
        </button>
      )}

      {/* 3-track badge */}
      <div className="flex items-center gap-2 pt-1 border-t border-border/20">
        <div className="flex gap-1">
          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">EDNA</span>
          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">ePsycho</span>
          <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">Chladni</span>
        </div>
        <span className="text-[8px] text-muted-foreground">3-Schienen Precision</span>
      </div>
    </div>
  );
}

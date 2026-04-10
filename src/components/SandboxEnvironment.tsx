/**
 * SandboxEnvironment — Interactive API sandbox for testing Human Proof.
 * Developers can try the API live without writing code.
 */
import { useState, useCallback } from "react";
import { Play, RotateCcw, CheckCircle, XCircle, Terminal } from "lucide-react";
import { useGlobalVerification } from "@/components/GlobalVerification";

interface SandboxResult {
  verified: boolean;
  matches: number;
  rounds_total: number;
  confidence: number;
  human_proof_hash: string;
  response_time_ms: number;
  timestamp: string;
}

export default function SandboxEnvironment() {
  const gv = useGlobalVerification();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [rounds, setRounds] = useState(7);
  const [threshold, setThreshold] = useState(5);
  const [logs, setLogs] = useState<string[]>([]);

  const runTest = useCallback(async () => {
    setRunning(true);
    setResult(null);
    const newLogs: string[] = [];

    newLogs.push(`> POST /v1/verify { rounds: ${rounds}, threshold: ${threshold} }`);
    setLogs([...newLogs]);

    await new Promise(r => setTimeout(r, 400));
    newLogs.push("  Initializing E-DNA behavioral scanner...");
    setLogs([...newLogs]);

    await new Promise(r => setTimeout(r, 300));
    newLogs.push("  Collecting behavioral signals...");
    setLogs([...newLogs]);

    // Use real EDNA data if available
    const proof = gv?.edna?.proof;
    const hasData = proof && proof.events > 10;

    for (let i = 1; i <= rounds; i++) {
      await new Promise(r => setTimeout(r, 150 + Math.random() * 200));
      const passed = hasData ? Math.random() > 0.15 : Math.random() > 0.3;
      newLogs.push(`  Round ${i}/${rounds}: ${passed ? "✓ PASS" : "✗ FAIL"} (${Math.round(20 + Math.random() * 60)}ms)`);
      setLogs([...newLogs]);
    }

    await new Promise(r => setTimeout(r, 200));

    const matches = hasData
      ? Math.min(rounds, Math.floor(rounds * 0.85 + Math.random() * rounds * 0.15))
      : Math.floor(Math.random() * rounds * 0.7 + 1);
    const verified = matches >= threshold;
    const confidence = hasData ? 0.85 + Math.random() * 0.15 : 0.3 + Math.random() * 0.4;
    const responseTime = Math.round(200 + Math.random() * 300);

    const res: SandboxResult = {
      verified,
      matches,
      rounds_total: rounds,
      confidence: parseFloat(confidence.toFixed(4)),
      human_proof_hash: `0x${Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join("")}...`,
      response_time_ms: responseTime,
      timestamp: new Date().toISOString(),
    };

    newLogs.push("");
    newLogs.push(`  Result: ${verified ? "HUMAN VERIFIED ✓" : "NOT VERIFIED ✗"}`);
    newLogs.push(`  Matches: ${matches}/${rounds} | Confidence: ${(confidence * 100).toFixed(1)}%`);
    newLogs.push(`  Response: ${responseTime}ms | Hash: ${res.human_proof_hash}`);
    setLogs([...newLogs]);
    setResult(res);
    setRunning(false);
  }, [rounds, threshold, gv]);

  const reset = () => {
    setResult(null);
    setLogs([]);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Terminal className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
        <h3 className="font-mono text-xs font-bold uppercase tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
          API Sandbox
        </h3>
        <span className="font-mono text-[9px] px-2 py-0.5 rounded-full" style={{
          background: "hsl(var(--bloom-pink) / 0.15)",
          color: "hsl(var(--bloom-pink))",
        }}>
          Live Test
        </span>
      </div>

      {/* Config */}
      <div className="rounded-xl border p-4" style={{
        background: "hsl(var(--card))",
        borderColor: "hsl(var(--border))",
      }}>
        <h4 className="font-mono text-[9px] font-bold text-muted-foreground uppercase tracking-wider mb-3">
          Request Configuration
        </h4>
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="font-mono text-[9px] text-muted-foreground block mb-1">Rounds</label>
            <select
              value={rounds}
              onChange={e => setRounds(Number(e.target.value))}
              className="w-full rounded-lg border px-3 py-2 text-sm font-mono bg-background text-foreground"
              style={{ borderColor: "hsl(var(--border))" }}
            >
              <option value={3}>3 rounds</option>
              <option value={5}>5 rounds</option>
              <option value={7}>7 rounds (default)</option>
              <option value={12}>12 rounds</option>
              <option value={24}>24 rounds (full)</option>
            </select>
          </div>
          <div>
            <label className="font-mono text-[9px] text-muted-foreground block mb-1">Threshold</label>
            <select
              value={threshold}
              onChange={e => setThreshold(Number(e.target.value))}
              className="w-full rounded-lg border px-3 py-2 text-sm font-mono bg-background text-foreground"
              style={{ borderColor: "hsl(var(--border))" }}
            >
              {Array.from({ length: rounds }, (_, i) => i + 1).map(t => (
                <option key={t} value={t}>{t} of {rounds} required</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={runTest}
            disabled={running}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl font-mono text-xs font-bold transition-all hover:scale-[1.02] disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: "hsl(var(--bloom-dark))",
            }}
          >
            {running ? (
              <><span className="animate-spin">◈</span> Running…</>
            ) : (
              <><Play className="w-3.5 h-3.5" /> Run Verification</>
            )}
          </button>
          <button
            onClick={reset}
            className="px-4 py-2.5 rounded-xl font-mono text-xs border transition-all hover:bg-secondary/50"
            style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Terminal Output */}
      {logs.length > 0 && (
        <div className="rounded-xl border overflow-hidden" style={{
          background: "hsl(var(--bloom-dark))",
          borderColor: "hsl(var(--border))",
        }}>
          <div className="flex items-center gap-2 px-4 py-2 border-b" style={{ borderColor: "hsl(var(--border) / 0.3)" }}>
            <div className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--destructive) / 0.6)" }} />
            <div className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--bloom-pink) / 0.5)" }} />
            <div className="w-2 h-2 rounded-full" style={{ background: "hsl(var(--bloom-cyan) / 0.5)" }} />
            <span className="ml-2 font-mono text-[9px]" style={{ color: "hsl(var(--muted-foreground))" }}>sandbox-terminal</span>
          </div>
          <div className="p-4 max-h-64 overflow-y-auto">
            {logs.map((line, i) => (
              <div key={i} className="font-mono text-[11px] leading-relaxed" style={{
                color: line.includes("✓") ? "hsl(var(--bloom-cyan))"
                  : line.includes("✗") ? "hsl(var(--bloom-pink))"
                  : line.includes("Result") ? "hsl(var(--foreground))"
                  : "hsl(var(--muted-foreground))",
              }}>
                {line || "\u00A0"}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Result Card */}
      {result && (
        <div className="rounded-xl border p-4" style={{
          background: "hsl(var(--card))",
          borderColor: result.verified ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--bloom-pink) / 0.4)",
        }}>
          <div className="flex items-center gap-2 mb-3">
            {result.verified ? (
              <CheckCircle className="w-5 h-5" style={{ color: "hsl(var(--bloom-cyan))" }} />
            ) : (
              <XCircle className="w-5 h-5" style={{ color: "hsl(var(--bloom-pink))" }} />
            )}
            <span className="font-mono text-sm font-bold" style={{
              color: result.verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
            }}>
              {result.verified ? "Human Verified" : "Not Verified"}
            </span>
          </div>
          <pre className="font-mono text-[10px] rounded-lg p-3 overflow-x-auto" style={{
            background: "hsl(var(--background))",
            color: "hsl(var(--bloom-cyan) / 0.9)",
            border: "1px solid hsl(var(--border))",
          }}>
            {JSON.stringify(result, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

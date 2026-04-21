/**
 * Live — Public dashboard of verified humans across participating platforms.
 * Polls the edna-counts edge function every 5 seconds (30s rolling window).
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { supabase } from "@/integrations/supabase/client";

type Counts = {
  total: number;
  by_platform: Record<string, number>;
  meta: Record<string, { name: string }>;
  avg_liveness: number;
  window_seconds: number;
  ts: number;
};

const POLL_MS = 5000;

export default function Live() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function fetchCounts() {
      try {
        const { data, error } = await supabase.functions.invoke("edna-counts", { method: "GET" });
        if (cancelled) return;
        if (error) throw error;
        setCounts(data as Counts);
        setError(null);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || "fetch failed");
      }
    }
    fetchCounts();
    const iv = setInterval(() => { fetchCounts(); setTick((t) => t + 1); }, POLL_MS);
    return () => { cancelled = true; clearInterval(iv); };
  }, []);

  const ranked = useMemo(() => {
    if (!counts) return [];
    return Object.entries(counts.by_platform).sort(([, a], [, b]) => b - a);
  }, [counts]);

  return (
    <PageLayout title="Humans Live · OpenOS" maxWidth="max-w-3xl">
      <div className="space-y-6">
        {/* Header / live indicator */}
        <div className="flex items-center gap-3">
          <span
            className={`w-2 h-2 rounded-full ${counts ? "animate-pulse" : ""}`}
            style={{ background: counts ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))" }}
          />
          <span className="font-mono text-[10px] tracking-[3px] uppercase text-muted-foreground">
            {counts ? `LIVE · ${counts.window_seconds}s WINDOW · EDNA-1` : "CONNECTING…"}
          </span>
        </div>

        {/* Total */}
        <div
          className="rounded-2xl border p-8 text-center"
          style={{
            borderColor: "hsl(var(--bloom-pink) / 0.2)",
            background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.06), hsl(var(--bloom-cyan) / 0.03))",
          }}
        >
          <div className="font-mono text-[10px] tracking-[3px] uppercase text-muted-foreground mb-2">
            VERIFIED HUMANS ONLINE
          </div>
          <div
            className="font-display text-6xl font-bold tabular-nums"
            style={{ color: "hsl(var(--bloom-pink))" }}
          >
            {counts ? counts.total.toLocaleString("de-CH") : "—"}
          </div>
          <div className="font-mono text-[9px] text-muted-foreground mt-3 opacity-70">
            avg liveness {counts ? counts.avg_liveness.toFixed(3) : "—"} · updated{" "}
            {counts?.ts ? new Date(counts.ts).toLocaleTimeString() : "—"}
          </div>
        </div>

        {/* Per-platform */}
        <div>
          <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-3">
            BY PLATFORM
          </div>

          {error && (
            <div className="rounded-xl border p-4 text-center font-mono text-xs"
              style={{ borderColor: "hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
              {error}
            </div>
          )}

          {!error && ranked.length === 0 && (
            <div className="rounded-xl border p-8 text-center font-mono text-xs text-muted-foreground"
              style={{ borderColor: "hsl(var(--border))" }}>
              No platforms streaming yet.
              <div className="mt-3">
                <Link to="/register" className="underline" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  Register your platform →
                </Link>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {ranked.map(([domain, count]) => {
              const name = counts?.meta?.[domain]?.name || domain;
              const pct = counts && counts.total ? (count / counts.total) * 100 : 0;
              return (
                <div
                  key={domain}
                  className="rounded-xl border p-4"
                  style={{ borderColor: "hsl(var(--border))" }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan))" }} />
                      <span className="font-mono text-sm font-bold">{name}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{domain}</span>
                    </div>
                    <span className="font-mono text-sm font-bold tabular-nums">
                      {count.toLocaleString("de-CH")}
                    </span>
                  </div>
                  <div className="h-1 rounded overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                    <div
                      className="h-full transition-all duration-700"
                      style={{
                        width: `${pct}%`,
                        background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* CTA */}
        <div className="rounded-xl border p-4 text-center" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="font-mono text-[10px] text-muted-foreground mb-2">
            Want your platform on this list?
          </div>
          <Link
            to="/register"
            className="inline-block font-mono text-xs font-bold px-4 py-2 rounded-lg border transition-all active:scale-95"
            style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "hsl(var(--bloom-cyan) / 0.1)",
              color: "hsl(var(--bloom-cyan))",
            }}
          >
            Register a Platform →
          </Link>
        </div>
      </div>
    </PageLayout>
  );
}

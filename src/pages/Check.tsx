/**
 * /check — Trust Score lookup tool.
 * Enter a social handle, get a 0–100 trust score with signal breakdown.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState } from "react";
import { z } from "zod";
import PageLayout from "@/components/PageLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const schema = z.object({
  platform: z.enum(["x", "farcaster", "instagram", "linkedin"]),
  handle: z.string().trim().min(1).max(64).regex(/^@?[a-zA-Z0-9_.\-]+$/, "Invalid handle"),
});

interface Result {
  platform: string;
  handle: string;
  score: number;
  signals: { hbid_linked: boolean; badge_posted: boolean; timing: boolean; network: number };
  cached: boolean;
}

const SIGNAL_LABELS: Record<string, { label: string; weight: string }> = {
  hbid_linked: { label: "Heart-Bloom ID linked", weight: "40 pts" },
  badge_posted: { label: "Public proof posted", weight: "25 pts" },
  timing: { label: "Link verified ≥ 7 days", weight: "20 pts" },
  network: { label: "Cross-platform network", weight: "up to 15 pts" },
};

function scoreColor(score: number): string {
  if (score >= 75) return "hsl(var(--bloom-cyan))";
  if (score >= 40) return "hsl(45 90% 55%)";
  return "hsl(var(--destructive))";
}

function scoreLabel(score: number): string {
  if (score >= 75) return "Trusted";
  if (score >= 40) return "Partial";
  if (score > 0) return "Low";
  return "Unverified";
}

export default function Check() {
  const [platform, setPlatform] = useState<string>("x");
  const [handle, setHandle] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  const runCheck = async () => {
    const parsed = schema.safeParse({ platform, handle });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message || "Invalid input");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const cleanHandle = parsed.data.handle.replace(/^@/, "").toLowerCase();
      const { data, error } = await supabase.functions.invoke("trust-check", {
        method: "GET",
        // edge function reads query params from URL — pass via body fallback
      });
      // supabase-js invoke doesn't pass query strings; call URL directly
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trust-check?platform=${parsed.data.platform}&handle=${encodeURIComponent(cleanHandle)}`;
      const res = await fetch(url, {
        headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Check failed");
      setResult(json);
      void error; void data;
    } catch (e: any) {
      toast.error(e?.message || "Trust check failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageLayout title="Trust Check">
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Trust Check</h1>
          <p className="text-sm text-muted-foreground">
            Look up the Heart-Bloom Trust Score (0–100) for any social handle.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Lookup</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <Select value={platform} onValueChange={setPlatform}>
                <SelectTrigger className="sm:w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="x">X (Twitter)</SelectItem>
                  <SelectItem value="farcaster">Farcaster</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                </SelectContent>
              </Select>
              <Input
                placeholder="@handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && runCheck()}
                maxLength={65}
              />
              <Button onClick={runCheck} disabled={loading || !handle.trim()}>
                {loading ? "Checking…" : "Check"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {result && (
          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    {result.platform} · @{result.handle}
                  </div>
                  <div className="text-sm font-medium" style={{ color: scoreColor(result.score) }}>
                    {scoreLabel(result.score)}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className="text-5xl font-bold tabular-nums"
                    style={{ color: scoreColor(result.score) }}
                  >
                    {result.score}
                  </div>
                  <div className="text-[10px] text-muted-foreground">/ 100</div>
                </div>
              </div>

              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full transition-all duration-700"
                  style={{ width: `${result.score}%`, background: scoreColor(result.score) }}
                />
              </div>

              <div className="space-y-2 pt-2">
                {Object.entries(SIGNAL_LABELS).map(([key, meta]) => {
                  const val = (result.signals as any)[key];
                  const active = key === "network" ? val > 0 : !!val;
                  return (
                    <div key={key} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className={active ? "text-foreground" : "text-muted-foreground"}>
                          {active ? "✓" : "○"}
                        </span>
                        <span className={active ? "text-foreground" : "text-muted-foreground"}>
                          {meta.label}
                          {key === "network" && val > 0 && (
                            <span className="text-xs text-muted-foreground ml-1">({val} other{val > 1 ? "s" : ""})</span>
                          )}
                        </span>
                      </div>
                      <span className="text-xs text-muted-foreground">{meta.weight}</span>
                    </div>
                  );
                })}
              </div>

              {result.cached && (
                <Badge variant="outline" className="text-[10px]">cached · refreshes every 24h</Badge>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base">How it works</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>The score combines four signals from the Heart-Bloom protocol:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong className="text-foreground">HBID linked</strong> — handle proven to control a Heart-Bloom ID</li>
              <li><strong className="text-foreground">Badge posted</strong> — public proof URL on file</li>
              <li><strong className="text-foreground">Timing</strong> — link is older than 7 days</li>
              <li><strong className="text-foreground">Network</strong> — same HBID verified on other platforms</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}

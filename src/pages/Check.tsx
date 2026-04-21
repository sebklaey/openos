/**
 * /check — Existence-based Proof of Humanity lookup.
 * Asks: "Have humans been present at this account in the last 24h?"
 * NOT: "is this specific human verified".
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
import { toast } from "sonner";

const schema = z.object({
  platform: z.enum(["x", "farcaster", "instagram", "linkedin"]),
  handle: z.string().trim().min(1).max(64).regex(/^@?[a-zA-Z0-9_.\-]+$/, "Invalid handle"),
});

interface Result {
  account: string;
  window_hours: number;
  human_sessions: number;
  total_proofs: number;
  avg_liveness: number;
  last_seen_at: string | null;
  live_now: boolean;
}

function presenceLabel(r: Result): { label: string; color: string } {
  if (r.live_now) return { label: "Human present now", color: "hsl(var(--bloom-cyan))" };
  if (r.human_sessions >= 5) return { label: "Frequently human", color: "hsl(var(--bloom-cyan))" };
  if (r.human_sessions >= 1) return { label: "Recently human", color: "hsl(45 90% 55%)" };
  return { label: "No human presence (24h)", color: "hsl(var(--muted-foreground))" };
}

function timeAgo(iso: string | null): string {
  if (!iso) return "—";
  const ms = Date.now() - new Date(iso).getTime();
  const m = Math.floor(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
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
      const account = `${parsed.data.platform}:${cleanHandle}`;
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/trust-check?account=${encodeURIComponent(account)}`;
      const res = await fetch(url, {
        headers: {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Check failed");
      setResult(json);
    } catch (e: any) {
      toast.error(e?.message || "Check failed");
    } finally {
      setLoading(false);
    }
  };

  const presence = result ? presenceLabel(result) : null;

  return (
    <PageLayout title="Proof of Human Presence">
      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Proof of Human Presence</h1>
          <p className="text-sm text-muted-foreground">
            Has a human been present at this account in the last 24 hours?
            <br />
            <span className="text-xs">No identity. No tracking. Just presence.</span>
          </p>
        </div>

        <Card>
          <CardHeader><CardTitle className="text-base">Lookup</CardTitle></CardHeader>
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

        {result && presence && (
          <Card>
            <CardContent className="pt-6 space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-wider text-muted-foreground">
                    {result.account}
                  </div>
                  <div className="text-lg font-semibold mt-1" style={{ color: presence.color }}>
                    {presence.label}
                  </div>
                </div>
                {result.live_now && (
                  <Badge style={{ background: "hsl(var(--bloom-cyan))", color: "hsl(var(--background))" }}>
                    ● LIVE
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <Stat label="Human sessions" value={result.human_sessions.toString()} sub="last 24h" />
                <Stat label="Proof blocks" value={result.total_proofs.toString()} sub="signed" />
                <Stat label="Avg liveness" value={`${Math.round(result.avg_liveness * 100)}%`} sub="entropy" />
              </div>

              <div className="text-xs text-muted-foreground border-t border-border pt-3">
                Last human signal: <span className="text-foreground">{timeAgo(result.last_seen_at)}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader><CardTitle className="text-base">How it works</CardTitle></CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              Every active session produces a chain of EDNA-1 signatures from real
              behavioral entropy. Each signature is anonymous and only links to others
              <strong className="text-foreground"> within the same session</strong> —
              never across sessions, never to an identity.
            </p>
            <p>
              This tool counts how many such session-chains were attached to an account
              in the last 24 hours. It answers <em>"was a human here?"</em> — never
              <em> "who"</em>.
            </p>
            <ul className="list-disc pl-5 space-y-1 pt-1">
              <li><strong className="text-foreground">Sessions</strong> — distinct chains of ≥2 linked proofs</li>
              <li><strong className="text-foreground">Liveness</strong> — behavioral entropy confidence (0–100%)</li>
              <li><strong className="text-foreground">Live now</strong> — last proof within 60 seconds</li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-lg border border-border bg-card/50 p-3">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold tabular-nums text-foreground">{value}</div>
      <div className="text-[10px] text-muted-foreground">{sub}</div>
    </div>
  );
}

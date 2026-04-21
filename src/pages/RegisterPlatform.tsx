/**
 * RegisterPlatform — Self-service registration for platforms.
 * Returns a public key + DNS-TXT challenge. After publishing the TXT record,
 * the platform clicks "Verify DNS" to flip verified=true.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState } from "react";
import PageLayout from "@/components/PageLayout";
import { supabase } from "@/integrations/supabase/client";

interface Registration {
  domain: string;
  display_name: string;
  public_key: string;
  dns_challenge: string;
  verified: boolean;
  txt_record_name: string;
  txt_record_value: string;
  existing?: boolean;
}

export default function RegisterPlatform() {
  const [domain, setDomain] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reg, setReg] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyResult, setVerifyResult] = useState<any>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const copy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 1500);
  };

  async function register() {
    setError(null);
    setLoading(true);
    setVerifyResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("platform-register", {
        body: {
          domain: domain.trim().toLowerCase(),
          display_name: name.trim(),
          contact_email: email.trim() || undefined,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);
      setReg(data as Registration);
    } catch (e: any) {
      setError(e?.message || "registration failed");
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    if (!reg) return;
    setVerifying(true);
    setVerifyResult(null);
    try {
      const { data, error } = await supabase.functions.invoke("platform-verify-dns", {
        body: { domain: reg.domain },
      });
      if (error) throw error;
      setVerifyResult(data);
      if ((data as any)?.verified) {
        setReg({ ...reg, verified: true });
      }
    } catch (e: any) {
      setVerifyResult({ ok: false, error: e?.message || "verify failed" });
    } finally {
      setVerifying(false);
    }
  }

  const snippet = reg
    ? `<script src="https://openos.space/embed.js"\n        data-platform="${reg.domain}"\n        data-key="${reg.public_key}"><\/script>`
    : "";

  return (
    <PageLayout title="Register Platform · OpenOS" maxWidth="max-w-2xl">
      <div className="space-y-6">
        {/* Intro */}
        <div
          className="rounded-2xl border p-6 text-center"
          style={{
            borderColor: "hsl(var(--bloom-cyan) / 0.2)",
            background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), hsl(var(--bloom-pink) / 0.03))",
          }}
        >
          <div className="font-display text-2xl font-bold mb-2" style={{ color: "hsl(var(--bloom-cyan))" }}>
            Stream Verified Humans
          </div>
          <p className="font-mono text-xs text-muted-foreground max-w-md mx-auto">
            Register your platform, prove domain ownership via DNS-TXT, embed one script tag.
            Your tile then shows up on <span className="text-foreground">/live</span> with verified-human counts.
          </p>
        </div>

        {/* Step 1 — register */}
        {!reg && (
          <div className="rounded-xl border p-5 space-y-4" style={{ borderColor: "hsl(var(--border))" }}>
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
              ① REGISTER
            </div>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Domain</label>
                <input
                  type="text"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  placeholder="example.com"
                  className="w-full bg-background border rounded-lg px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  style={{ borderColor: "hsl(var(--border))" }}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Display Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Example"
                  className="w-full bg-background border rounded-lg px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  style={{ borderColor: "hsl(var(--border))" }}
                />
              </div>
              <div>
                <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Contact Email (optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ops@example.com"
                  className="w-full bg-background border rounded-lg px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  style={{ borderColor: "hsl(var(--border))" }}
                />
              </div>
            </div>
            <button
              onClick={register}
              disabled={loading || !domain || !name}
              className="w-full font-mono text-xs font-bold px-4 py-3 rounded-lg border transition-all active:scale-95 disabled:opacity-50"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                background: "hsl(var(--bloom-cyan) / 0.1)",
                color: "hsl(var(--bloom-cyan))",
              }}
            >
              {loading ? "REGISTERING…" : "REGISTER →"}
            </button>
            {error && (
              <div className="font-mono text-[11px]" style={{ color: "hsl(var(--destructive))" }}>
                {error}
              </div>
            )}
          </div>
        )}

        {/* Step 2 — DNS */}
        {reg && (
          <>
            <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
                ② PROVE DOMAIN OWNERSHIP
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                Add this TXT record to <span className="text-foreground">{reg.domain}</span>:
              </p>
              <div className="grid grid-cols-[auto_1fr] gap-2 text-[11px] font-mono">
                <div className="text-muted-foreground">name:</div>
                <div className="flex items-center justify-between gap-2 rounded px-2 py-1 border"
                  style={{ borderColor: "hsl(var(--border))" }}>
                  <code>{reg.txt_record_name}</code>
                  <button onClick={() => copy(reg.txt_record_name, "name")} className="text-[9px] opacity-70 hover:opacity-100">
                    {copied === "name" ? "✓" : "copy"}
                  </button>
                </div>
                <div className="text-muted-foreground">value:</div>
                <div className="flex items-center justify-between gap-2 rounded px-2 py-1 border break-all"
                  style={{ borderColor: "hsl(var(--border))" }}>
                  <code>openos-verify={reg.dns_challenge}</code>
                  <button onClick={() => copy(`openos-verify=${reg.dns_challenge}`, "val")} className="text-[9px] opacity-70 hover:opacity-100">
                    {copied === "val" ? "✓" : "copy"}
                  </button>
                </div>
              </div>

              <button
                onClick={verify}
                disabled={verifying}
                className="w-full font-mono text-xs font-bold px-4 py-3 rounded-lg border transition-all active:scale-95 disabled:opacity-50"
                style={{
                  borderColor: reg.verified ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--bloom-pink) / 0.3)",
                  background: reg.verified ? "hsl(var(--bloom-cyan) / 0.1)" : "hsl(var(--bloom-pink) / 0.1)",
                  color: reg.verified ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
                }}
              >
                {reg.verified ? "✓ VERIFIED" : verifying ? "CHECKING DNS…" : "VERIFY DNS →"}
              </button>

              {verifyResult && !verifyResult.verified && (
                <div className="font-mono text-[10px] text-muted-foreground space-y-1">
                  <div>{verifyResult.hint || verifyResult.error || "Not found yet — DNS can take a few minutes."}</div>
                  {verifyResult.found_records?.length > 0 && (
                    <div className="opacity-70">found: {verifyResult.found_records.join(", ")}</div>
                  )}
                </div>
              )}
            </div>

            {/* Step 3 — embed */}
            <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="flex items-center justify-between">
                <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
                  ③ EMBED SNIPPET
                </div>
                <button
                  onClick={() => copy(snippet, "snip")}
                  className="font-mono text-[9px] font-bold px-3 py-1 rounded-lg border"
                  style={{
                    borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                    background: "hsl(var(--bloom-cyan) / 0.1)",
                    color: "hsl(var(--bloom-cyan))",
                  }}
                >
                  {copied === "snip" ? "✓ COPIED" : "COPY"}
                </button>
              </div>
              <pre
                className="font-mono text-[11px] leading-relaxed rounded-lg p-4 overflow-x-auto whitespace-pre-wrap"
                style={{
                  background: "hsl(var(--bloom-dark))",
                  color: "hsl(var(--bloom-cyan))",
                  border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
                }}
              >
                {snippet}
              </pre>
              <div className="font-mono text-[10px] text-muted-foreground">
                Public key: <code>{reg.public_key}</code>
              </div>
            </div>
          </>
        )}
      </div>
    </PageLayout>
  );
}

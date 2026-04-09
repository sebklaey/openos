/**
 * /verify — OAuth-style login page for third-party integrations.
 * When visited without params, shows standalone identity verification status.
 */
import { useEffect, useState, useRef } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";
import { getCertificateCount, exportCertificate, SYSTEM_ADDRESS } from "@/lib/gasless-text";
import { getSignCount } from "@/lib/auto-sign";

const API_BASE = `https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1`;

export default function Verify() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"collecting" | "issuing" | "done" | "error">("collecting");
  const issuedRef = useRef(false);

  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const state = params.get("state") || "";
  const isOAuthMode = !!clientId;

  useEffect(() => {
    if (isOAuthMode && !redirectUri) setError("Missing redirect_uri parameter");
  }, [isOAuthMode, redirectUri]);

  // OAuth mode: When Genesis is complete, issue token and redirect
  useEffect(() => {
    if (!isOAuthMode) return;
    if (!gv?.verified || issuedRef.current || error) return;
    if (!clientId || !redirectUri) return;

    issuedRef.current = true;
    setStatus("issuing");

    (async () => {
      try {
        const resp = await fetch(`${API_BASE}/issue-token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: clientId,
            match_count: 20,
            total_rounds: 24,
          }),
        });

        const data = await resp.json();
        if (!resp.ok) {
          setError(data.error || "Token issue failed");
          setStatus("error");
          return;
        }

        const url = new URL(redirectUri);
        url.searchParams.set("token", data.token);
        url.searchParams.set("verified", "true");
        if (state) url.searchParams.set("state", state);

        setStatus("done");
        setTimeout(() => { window.location.href = url.toString(); }, 800);
      } catch (e: any) {
        setError(e.message);
        setStatus("error");
      }
    })();
  }, [gv?.verified, clientId, redirectUri, state, error, isOAuthMode]);

  // Standalone mode — show identity verification status
  if (!isOAuthMode) {
    return <StandaloneVerify navigate={navigate} gv={gv} />;
  }

  // OAuth mode
  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <VerifyHeader />

        <div className="rounded-2xl border border-border/60 p-6" style={{ background: "hsl(var(--card))" }}>
          {error ? (
            <div className="space-y-3">
              <div className="w-10 h-10 mx-auto rounded-full flex items-center justify-center" style={{ background: "hsl(var(--bloom-pink) / 0.15)" }}>
                <span className="text-lg">✗</span>
              </div>
              <p className="text-sm font-mono" style={{ color: "hsl(var(--bloom-pink))" }}>{error}</p>
              <button onClick={() => window.history.back()} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">← Go back</button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center" style={{
                background: status === "done" ? "hsl(var(--bloom-cyan) / 0.15)" : "hsl(var(--bloom-pink) / 0.1)",
                border: `1px solid ${status === "done" ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--bloom-pink) / 0.2)"}`,
              }}>
                {status === "done" ? (
                  <span className="text-xl" style={{ color: "hsl(var(--bloom-cyan))" }}>✦</span>
                ) : (
                  <div className="w-5 h-5 rounded-full" style={{
                    border: "2px solid hsl(var(--bloom-pink))",
                    borderTopColor: "transparent",
                    animation: "spin 1s linear infinite",
                  }} />
                )}
              </div>

              <div>
                <h2 className="font-orbitron text-sm font-bold text-foreground mb-1">
                  {status === "collecting" && "Collecting Genesis Data"}
                  {status === "issuing" && "Issuing Verification Token"}
                  {status === "done" && "Verified — Redirecting"}
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  {status === "collecting" && "Behavioral analysis running in background — play with the ball"}
                  {status === "issuing" && "Creating cryptographic proof of humanity"}
                  {status === "done" && `Returning to ${(() => { try { return new URL(redirectUri).hostname; } catch { return redirectUri; } })()}`}
                </p>
              </div>

              {status === "collecting" && (
                <div>
                  <BilliardBall active={true} />
                  <p className="text-[8px] text-muted-foreground font-mono mt-2 opacity-60">
                    ◈ Identity signals being collected · 3-Cycle Genesis Protocol
                  </p>
                </div>
              )}

              {redirectUri && (
                <div className="rounded-lg p-2 border border-border/30" style={{ background: "hsl(var(--muted) / 0.3)" }}>
                  <p className="text-[9px] text-muted-foreground font-mono">
                    Redirecting to <span className="text-foreground">{(() => { try { return new URL(redirectUri).hostname; } catch { return redirectUri; } })()}</span>
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <p className="text-[8px] text-muted-foreground font-mono mt-4 opacity-60">
          Powered by OpenOS Human Identity Protocol · Genesis v2
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

function VerifyHeader() {
  return (
    <div className="mb-8">
      <div className="inline-flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
          background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
        }}>
          <span className="text-white font-bold text-sm">O</span>
        </div>
        <span className="font-orbitron text-lg font-bold text-foreground">OpenOS</span>
      </div>
      <p className="text-xs text-muted-foreground font-mono">Human Identity Protocol — Verification</p>
    </div>
  );
}

function StandaloneVerify({ navigate, gv }: { navigate: (p: string) => void; gv: ReturnType<typeof useGlobalVerification> }) {
  const chain = gv?.chain;
  const isRecognized = chain?.phase === "recognized";
  const certCount = getCertificateCount();
  const signCounts = getSignCount();
  const totalSigs = Object.values(signCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md text-center">
        <VerifyHeader />

        <div className="rounded-2xl border border-border/60 p-6 space-y-6" style={{ background: "hsl(var(--card))" }}>
          {/* Identity Status */}
          <div className="space-y-3">
            <div className="w-16 h-16 mx-auto rounded-full flex items-center justify-center" style={{
              background: isRecognized ? "hsl(var(--bloom-cyan) / 0.12)" : "hsl(var(--bloom-pink) / 0.08)",
              border: `2px solid ${isRecognized ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border) / 0.4)"}`,
            }}>
              {isRecognized ? (
                <span className="text-2xl" style={{ color: "hsl(var(--bloom-cyan))" }}>✦</span>
              ) : (
                <div className="w-6 h-6 rounded-full" style={{
                  border: "2px solid hsl(var(--muted-foreground))",
                  borderTopColor: "transparent",
                  animation: "spin 1.5s linear infinite",
                }} />
              )}
            </div>

            <div>
              <h2 className="font-orbitron text-base font-bold text-foreground mb-1">
                {isRecognized ? "Identity Verified" : "Identity Forming"}
              </h2>
              <p className="text-xs text-muted-foreground font-mono">
                {isRecognized
                  ? `Recognized as HUMAN · ${chain?.displayId || "—"}`
                  : "Behavioral analysis in progress — Genesis Protocol active"}
              </p>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-border/40 p-3">
              <div className="font-mono text-lg font-bold text-primary">{certCount}</div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">Certificates</div>
            </div>
            <div className="rounded-xl border border-border/40 p-3">
              <div className="font-mono text-lg font-bold text-accent">{totalSigs}</div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">Signatures</div>
            </div>
            <div className="rounded-xl border border-border/40 p-3">
              <div className="font-mono text-lg font-bold text-foreground">
                {isRecognized ? "✦" : "○"}
              </div>
              <div className="text-[8px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">
                {isRecognized ? "Verified" : "Pending"}
              </div>
            </div>
          </div>

          {/* Track Signatures */}
          {totalSigs > 0 && (
            <div className="rounded-xl border border-border/30 p-3 text-left">
              <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground mb-2">
                EIP-712 Signatures by Track
              </div>
              <div className="space-y-1.5">
                {Object.entries(signCounts).filter(([, v]) => v > 0).map(([track, count]) => (
                  <div key={track} className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-foreground/80 uppercase">{track}</span>
                    <span className="text-[10px] font-mono text-accent">{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Security Info */}
          <div className="flex flex-wrap justify-center gap-1.5">
            {["EIP-712", "CNSA 2.0", "SHA-512", "0 Gas", "Post-Quantum"].map(tag => (
              <span key={tag} className="text-[8px] font-mono font-medium px-1.5 py-0.5 rounded bg-secondary text-secondary-foreground border border-border/50">
                {tag}
              </span>
            ))}
          </div>

          {/* System Signer */}
          <div className="rounded-lg p-2 border border-border/30" style={{ background: "hsl(var(--muted) / 0.3)" }}>
            <p className="text-[9px] text-muted-foreground font-mono">
              System Signer: <span className="text-foreground/70">{SYSTEM_ADDRESS.slice(0, 10)}…{SYSTEM_ADDRESS.slice(-6)}</span>
            </p>
            <p className="text-[8px] text-muted-foreground font-mono mt-0.5">
              All signatures unforgeable · Server-side EIP-712
            </p>
          </div>
        </div>

        {/* Navigation */}
        <div className="mt-4 flex justify-center gap-3">
          <button onClick={() => navigate("/")} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">
            ← Identity
          </button>
          <button onClick={() => navigate("/human")} className="text-xs text-primary hover:text-primary/80 font-mono transition-colors">
            ◈ Human Proof
          </button>
          <button onClick={() => navigate("/docs")} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">
            Docs →
          </button>
        </div>

        <p className="text-[8px] text-muted-foreground font-mono mt-3 opacity-60">
          Powered by OpenOS Human Identity Protocol · Genesis v2
        </p>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

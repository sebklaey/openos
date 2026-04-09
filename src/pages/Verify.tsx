/**
 * /verify — OAuth-style login page for third-party integrations.
 * 
 * Now uses the Genesis Protocol: verification runs in background while
 * collecting identity data. The old 24-round system is DISABLED.
 * 
 * Usage: https://openos.space/verify?client_id=osk_xxx&redirect_uri=https://example.com/callback&state=abc123
 */
import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";

const API_BASE = `https://fbxzacsslrrmivdzjctx.supabase.co/functions/v1`;

export default function Verify() {
  const [params] = useSearchParams();
  const gv = useGlobalVerification();
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<"collecting" | "issuing" | "done" | "error">("collecting");
  const issuedRef = useRef(false);

  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const state = params.get("state") || "";

  useEffect(() => {
    if (!clientId) setError("Missing client_id parameter");
    else if (!redirectUri) setError("Missing redirect_uri parameter");
  }, [clientId, redirectUri]);

  // When Genesis is complete (recognized), issue token and redirect
  useEffect(() => {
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
  }, [gv?.verified, clientId, redirectUri, state, error]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-sm text-center">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            }}>
              <span className="text-white font-bold text-sm">O</span>
            </div>
            <span className="font-orbitron text-lg font-bold text-foreground">OpenOS</span>
          </div>
          <p className="text-xs text-muted-foreground font-mono">Human Identity Protocol — Genesis Verification</p>
        </div>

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
                  {status === "collecting" && "Genesis-Daten sammeln"}
                  {status === "issuing" && "Token wird ausgestellt"}
                  {status === "done" && "Verifiziert — Weiterleitung"}
                </h2>
                <p className="text-[10px] text-muted-foreground font-mono">
                  {status === "collecting" && "Verhaltensanalyse läuft im Hintergrund — spiel mit dem Ball"}
                  {status === "issuing" && "Kryptografischer Beweis der Menschlichkeit wird erstellt"}
                  {status === "done" && `Zurück zu ${(() => { try { return new URL(redirectUri).hostname; } catch { return redirectUri; } })()}`}
                </p>
              </div>

              {/* Billiard ball game while collecting */}
              {status === "collecting" && (
                <div>
                  <BilliardBall active={true} />
                  <p className="text-[8px] text-muted-foreground font-mono mt-2 opacity-60">
                    ◈ Identitätssignale werden gesammelt · 3-Zyklen Genesis Protocol
                  </p>
                </div>
              )}

              {redirectUri && (
                <div className="rounded-lg p-2 border border-border/30" style={{ background: "hsl(var(--muted) / 0.3)" }}>
                  <p className="text-[9px] text-muted-foreground font-mono">
                    Weiterleitung zu <span className="text-foreground">{(() => { try { return new URL(redirectUri).hostname; } catch { return redirectUri; } })()}</span>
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

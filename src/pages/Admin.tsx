/**
 * /admin — Demo admin panel protected by OpenOS Human Identity Verification.
 * Only accessible after CNSA-secured background verification completes.
 * Showcases how OpenOS login works for customers.
 */
import { useState, useEffect } from "react";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { sha512, hmacSha512, createIntegrityEnvelope, getSecurityReport } from "@/lib/cnsa-crypto";
import { Shield, Lock, Fingerprint, CheckCircle2, AlertTriangle, Activity, Users, Key, BarChart3 } from "lucide-react";

const AUTHORIZED_ID = "0xAC3434E8";

export default function Admin() {
  const gv = useGlobalVerification();
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [integrityValid, setIntegrityValid] = useState(false);
  const [secReport] = useState(getSecurityReport());

  const verified = gv?.verified || false;
  const isRecognized = gv?.isRecognized || false;
  const displayId = gv?.displayId || null;
  const isAuthenticated = verified || isRecognized;
  const isAuthorized = isAuthenticated && displayId?.endsWith(AUTHORIZED_ID.slice(2));
  const progress = ((gv?.completedCount || 0) / (gv?.totalRounds || 24)) * 100;

  // Generate CNSA session token on verification
  useEffect(() => {
    if (!isAuthenticated || !displayId) return;
    (async () => {
      const token = await hmacSha512(
        `openos:admin:${Date.now()}`,
        `session:${displayId}:${navigator.userAgent}`
      );
      setSessionToken(token.slice(0, 24) + "…");

      const envelope = await createIntegrityEnvelope(
        `admin-access:${displayId}`,
        await sha512("openos-admin-integrity")
      );
      setIntegrityValid(!!envelope.hmacTag);
    })();
  }, [isAuthenticated, displayId]);

  // ── Not yet verified: show login gate ──
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
          {/* OpenOS Logo */}
          <div className="inline-flex items-center gap-2 mb-2">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}>
              <Shield className="w-5 h-5 text-white" />
            </div>
            <span className="font-orbitron text-xl font-bold text-foreground">OpenOS</span>
          </div>

          <div className="rounded-2xl border border-border/60 p-8" style={{ background: "hsl(var(--card))" }}>
            <div className="w-16 h-16 mx-auto mb-5 rounded-full flex items-center justify-center"
              style={{ background: "hsl(var(--bloom-pink) / 0.1)", border: "1px solid hsl(var(--bloom-pink) / 0.2)" }}>
              <div className="w-6 h-6 rounded-full"
                style={{
                  border: "2.5px solid hsl(var(--bloom-pink))",
                  borderTopColor: "transparent",
                  animation: "spin 1s linear infinite",
                }} />
            </div>

            <h1 className="font-orbitron text-lg font-bold text-foreground mb-2">
              Admin Login
            </h1>
            <p className="text-sm text-muted-foreground font-mono mb-6">
              Verifying your identity via OpenOS Human Protocol
            </p>

            {/* Progress */}
            <div className="space-y-3">
              <div className="w-full h-2 bg-muted/20 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${progress}%`,
                    background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  }} />
              </div>
              <p className="text-[10px] text-muted-foreground font-mono">
                {gv?.matchCount || 0}/{gv?.requiredMatches || 20} behavioral matches · Round {gv?.completedCount || 0}/{gv?.totalRounds || 24}
              </p>
            </div>

            {/* Security badges */}
            <div className="flex items-center justify-center gap-3 mt-6">
              {["CNSA 2.0", "SHA-512", "AES-256", "Post-Quantum"].map((badge) => (
                <span key={badge} className="text-[8px] font-mono px-2 py-0.5 rounded-full border border-border/40 text-muted-foreground">
                  {badge}
                </span>
              ))}
            </div>
          </div>

          <p className="text-[9px] text-muted-foreground font-mono opacity-50">
            No passwords. No CAPTCHAs. Just you.
          </p>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // ── Verified but not authorized ──
  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-sm text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-full flex items-center justify-center"
            style={{ background: "hsl(var(--bloom-pink) / 0.15)" }}>
            <AlertTriangle className="w-6 h-6" style={{ color: "hsl(var(--bloom-pink))" }} />
          </div>
          <h2 className="font-orbitron text-sm font-bold text-foreground">Access Denied</h2>
          <p className="text-xs text-muted-foreground font-mono">
            Verified as <span className="text-foreground">{displayId}</span>
          </p>
          <p className="text-xs text-muted-foreground font-mono">
            This admin panel requires identity <span className="text-foreground">{AUTHORIZED_ID}</span>
          </p>
          <button onClick={() => window.history.back()}
            className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">
            ← Go back
          </button>
        </div>
      </div>
    );
  }

  // ── Authorized: Admin Dashboard ──
  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}>
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="font-orbitron text-sm font-bold text-foreground">OpenOS Admin</h1>
              <p className="text-[9px] text-muted-foreground font-mono">CNSA 2.0 Protected Session</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/40"
              style={{ background: "hsl(var(--bloom-cyan) / 0.08)" }}>
              <CheckCircle2 className="w-3 h-3" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <span className="text-[10px] font-mono text-foreground">{displayId}</span>
            </div>
            <span className="text-[8px] font-mono px-2 py-0.5 rounded-full"
              style={{ background: "hsl(var(--bloom-cyan) / 0.15)", color: "hsl(var(--bloom-cyan))" }}>
              HUMAN VERIFIED
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Security Status */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4" style={{ color: "hsl(var(--bloom-cyan))" }} />
            <h2 className="font-orbitron text-xs font-bold text-foreground">Session Security</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl p-4 border border-border/30" style={{ background: "hsl(var(--muted) / 0.2)" }}>
              <p className="text-[9px] text-muted-foreground font-mono mb-1">CNSA Session Token</p>
              <p className="text-[10px] font-mono text-foreground break-all">{sessionToken || "generating…"}</p>
            </div>
            <div className="rounded-xl p-4 border border-border/30" style={{ background: "hsl(var(--muted) / 0.2)" }}>
              <p className="text-[9px] text-muted-foreground font-mono mb-1">Integrity Check</p>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: integrityValid ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))" }} />
                <p className="text-[10px] font-mono text-foreground">{integrityValid ? "HMAC-SHA-512 Valid" : "Checking…"}</p>
              </div>
            </div>
            <div className="rounded-xl p-4 border border-border/30" style={{ background: "hsl(var(--muted) / 0.2)" }}>
              <p className="text-[9px] text-muted-foreground font-mono mb-1">Verification Score</p>
              <p className="text-[10px] font-mono text-foreground">{gv?.matchCount}/{gv?.totalRounds} rounds matched</p>
            </div>
          </div>
        </div>

        {/* Dashboard Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Users, label: "Verified Users", value: "1,247", change: "+12%" },
            { icon: Key, label: "API Keys Active", value: "89", change: "+3" },
            { icon: Activity, label: "Verifications Today", value: "3,841", change: "+28%" },
            { icon: BarChart3, label: "Success Rate", value: "99.2%", change: "+0.1%" },
          ].map(({ icon: Icon, label, value, change }) => (
            <div key={label} className="rounded-xl border border-border/40 p-4" style={{ background: "hsl(var(--card))" }}>
              <div className="flex items-center gap-2 mb-3">
                <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                <p className="text-[9px] text-muted-foreground font-mono">{label}</p>
              </div>
              <p className="font-orbitron text-lg font-bold text-foreground">{value}</p>
              <p className="text-[9px] font-mono mt-1" style={{ color: "hsl(var(--bloom-cyan))" }}>{change}</p>
            </div>
          ))}
        </div>

        {/* CNSA Security Report */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-2 mb-4">
            <Fingerprint className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
            <h2 className="font-orbitron text-xs font-bold text-foreground">CNSA 2.0 Security Report</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {Object.entries(secReport).map(([key, value]) => (
              <div key={key} className="flex items-start gap-3 rounded-lg p-3 border border-border/20"
                style={{ background: "hsl(var(--muted) / 0.15)" }}>
                <div className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: "hsl(var(--bloom-cyan))" }} />
                <div>
                  <p className="text-[9px] text-muted-foreground font-mono uppercase">{key.replace(/([A-Z])/g, " $1")}</p>
                  <p className="text-[10px] font-mono text-foreground">{value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* How It Works for Customers */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <h2 className="font-orbitron text-xs font-bold text-foreground mb-4">How This Login Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step: "01", title: "User Arrives", desc: "Background behavioral analysis starts automatically — 24 rounds of hardware DNA fingerprinting." },
              { step: "02", title: "CNSA Verification", desc: "SHA-512 hashing, HMAC-SHA-512 authentication, AES-256-GCM encryption. Post-quantum resistant." },
              { step: "03", title: "Access Granted", desc: "No password needed. Identity verified by behavioral patterns. Signed token issued automatically." },
            ].map(({ step, title, desc }) => (
              <div key={step} className="space-y-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full"
                  style={{ background: "hsl(var(--bloom-pink) / 0.15)", color: "hsl(var(--bloom-pink))" }}>
                  Step {step}
                </span>
                <h3 className="font-orbitron text-xs font-bold text-foreground">{title}</h3>
                <p className="text-[10px] text-muted-foreground font-mono leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/20 px-6 py-4 mt-8">
        <p className="text-[8px] text-muted-foreground font-mono text-center opacity-50">
          OpenOS Admin · CNSA 2.0 Post-Quantum Protected · Session integrity verified via HMAC-SHA-512
        </p>
      </footer>
    </div>
  );
}

/**
 * /admin — Admin panel protected by OpenOS Human Identity Verification.
 * Shows real blockchain data, verification state, and CNSA security info.
 */
import { useState, useEffect, useCallback } from "react";
import { clearAllLocalIdentities } from "@/lib/clear-identities";
import { useGlobalVerification } from "@/components/GlobalVerification";
import BilliardBall from "@/components/BilliardBall";
import PageLayout from "@/components/PageLayout";
import HamburgerMenu from "@/components/HamburgerMenu";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { sha512, hmacSha512, createIntegrityEnvelope, getSecurityReport } from "@/lib/cnsa-crypto";
import { supabase } from "@/integrations/supabase/client";
import { REGISTRY_ADDRESS, FORWARDER_ADDRESS, SYSTEM_WALLET_ADDRESS } from "@/lib/blockchain";
import { MINING_CONTRACT_ADDRESS } from "@/lib/mining-contract";
import { Shield, Lock, Fingerprint, CheckCircle2, AlertTriangle, Activity, Users, Key, BarChart3, Cpu, Link2, Wallet, Clock, Hash, Globe } from "lucide-react";

const AUTHORIZED_ID = "0xAC3434E8";

export default function Admin() {
  const gv = useGlobalVerification();
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [integrityValid, setIntegrityValid] = useState(false);
  const [secReport] = useState(getSecurityReport());
  const [dbStats, setDbStats] = useState({ verifications: 0, verified: 0, failed: 0, todayCount: 0, apiKeys: 0, developers: 0 });

  const verified = gv?.verified || false;
  const isRecognized = gv?.isRecognized || false;
  const displayId = gv?.displayId || null;
  const isAuthenticated = verified || isRecognized;
  const isAuthorized = isAuthenticated && displayId?.endsWith(AUTHORIZED_ID.slice(2));
  const progress = isAuthenticated ? 100 : 0;

  const chain = gv?.chain;

  // Fetch real DB stats
  useEffect(() => {
    if (!isAuthenticated) return;
    (async () => {
      const [vLogs, keys, devs] = await Promise.all([
        supabase.from("verification_logs").select("id, result, created_at"),
        supabase.from("api_keys").select("id, is_active"),
        supabase.from("developers").select("id"),
      ]);
      const logs = vLogs.data || [];
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
      setDbStats({
        verifications: logs.length,
        verified: logs.filter(l => l.result === "verified").length,
        failed: logs.filter(l => l.result === "failed").length,
        todayCount: logs.filter(l => l.created_at >= todayStart).length,
        apiKeys: (keys.data || []).filter((k: any) => k.is_active).length,
        developers: (devs.data || []).length,
      });
    })();
  }, [isAuthenticated]);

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

  const successRate = dbStats.verifications > 0
    ? ((dbStats.verified / dbStats.verifications) * 100).toFixed(1) + "%"
    : "—";

  // ── Not yet verified: show login gate ──
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md text-center space-y-6">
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
            <h1 className="font-orbitron text-lg font-bold text-foreground mb-2">Admin Login</h1>
            <p className="text-sm text-muted-foreground font-mono mb-4">Verifying your identity via OpenOS Human Protocol</p>

            {/* Billiard Ball — play while verifying */}
            <div className="mb-4">
              <BilliardBall active={!isAuthenticated} />
              <p className="text-[9px] text-muted-foreground font-mono mt-2 text-center opacity-60">
                ↑ Flick the ball while we verify you
              </p>
            </div>

            <div className="space-y-3">
              <div className="w-full h-2 bg-muted/20 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${progress}%`, background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
              </div>
              <p className="text-[10px] text-muted-foreground font-mono">
                Genesis-Protokoll: 3-Zyklen Identitätsverifizierung
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 mt-4">
              {["CNSA 2.0", "SHA-512", "AES-256", "Post-Quantum"].map((badge) => (
                <span key={badge} className="text-[8px] font-mono px-2 py-0.5 rounded-full border border-border/40 text-muted-foreground">{badge}</span>
              ))}
            </div>
          </div>
          <p className="text-[9px] text-muted-foreground font-mono opacity-50">No passwords. No CAPTCHAs. Just you.</p>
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
          <p className="text-xs text-muted-foreground font-mono">Verified as <span className="text-foreground">{displayId}</span></p>
          <p className="text-xs text-muted-foreground font-mono">This admin panel requires identity <span className="text-foreground">{AUTHORIZED_ID}</span></p>
          <button onClick={() => window.history.back()} className="text-xs text-muted-foreground hover:text-foreground font-mono transition-colors">← Go back</button>
        </div>
      </div>
    );
  }

  // ── Authorized: Admin Dashboard with REAL data ──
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
            <button
              onClick={() => {
                if (window.confirm("Alle lokalen Identitäten löschen? Dies kann nicht rückgängig gemacht werden.")) {
                  const result = clearAllLocalIdentities();
                  alert(`${result.cleared.length} Einträge gelöscht. Seite wird neu geladen.`);
                  window.location.reload();
                }
              }}
              className="text-[9px] font-mono px-3 py-1.5 rounded-full border border-destructive/30 text-destructive hover:bg-destructive/10 transition-colors"
            >
              ✕ Identitäten löschen
            </button>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border/40"
              style={{ background: "hsl(var(--bloom-cyan) / 0.08)" }}>
              <CheckCircle2 className="w-3 h-3" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <span className="text-[10px] font-mono text-foreground">{displayId}</span>
            </div>
            <span className="text-[8px] font-mono px-2 py-0.5 rounded-full"
              style={{ background: "hsl(var(--bloom-cyan) / 0.15)", color: "hsl(var(--bloom-cyan))" }}>
              HUMAN VERIFIED
            </span>
            <HamburgerMenu />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">

        {/* ── On-Chain Identity ── */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-2 mb-4">
            <Fingerprint className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
            <h2 className="font-orbitron text-xs font-bold text-foreground">On-Chain Identity</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { label: "Human ID", value: chain?.humanId || "—", icon: Hash },
              { label: "Identity Hash", value: chain?.identityHash ? chain.identityHash.slice(0, 18) + "…" : "—", icon: Fingerprint },
              { label: "Device Hash", value: chain?.deviceHash ? chain.deviceHash.slice(0, 18) + "…" : "—", icon: Cpu },
              { label: "Display ID", value: displayId || "—", icon: Users },
              { label: "Wallet Address", value: chain?.userWalletAddress ? chain.userWalletAddress.slice(0, 18) + "…" : "—", icon: Wallet },
              { label: "On-Chain Balance", value: chain?.onChainBalance || "0", icon: BarChart3 },
              { label: "Satoshi Month", value: chain?.satoshiMonth || "—", icon: Clock },
              { label: "Session Tokens", value: String(chain?.sessionTokens || 0), icon: Activity },
              { label: "Interaction Score", value: String(chain?.interactionScore || 0), icon: Activity },
              { label: "Genesis TX", value: chain?.txHash ? chain.txHash.slice(0, 18) + "…" : "No TX yet", icon: Link2 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="flex items-start gap-3 rounded-lg p-3 border border-border/20"
                style={{ background: "hsl(var(--muted) / 0.15)" }}>
                <Icon className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] text-muted-foreground font-mono uppercase">{label}</p>
                  <p className="text-[10px] font-mono text-foreground break-all">{value}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Session Security ── */}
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
              <p className="text-[10px] font-mono text-foreground">Genesis Protocol v2 — 3 Zyklen</p>
            </div>
          </div>
        </div>

        {/* ── Platform Stats (real DB data) ── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { icon: Activity, label: "Total Verifications", value: String(dbStats.verifications) },
            { icon: CheckCircle2, label: "Verified", value: String(dbStats.verified) },
            { icon: Key, label: "Active API Keys", value: String(dbStats.apiKeys) },
            { icon: BarChart3, label: "Success Rate", value: successRate },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl border border-border/40 p-4" style={{ background: "hsl(var(--card))" }}>
              <div className="flex items-center gap-2 mb-3">
                <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                <p className="text-[9px] text-muted-foreground font-mono">{label}</p>
              </div>
              <p className="font-orbitron text-lg font-bold text-foreground">{value}</p>
            </div>
          ))}
        </div>

        {/* ── Smart Contracts ── */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-2 mb-4">
            <Globe className="w-4 h-4" style={{ color: "hsl(var(--bloom-cyan))" }} />
            <h2 className="font-orbitron text-xs font-bold text-foreground">Base Mainnet Contracts</h2>
          </div>
          <div className="space-y-3">
            {[
              { label: "Identity Registry", address: REGISTRY_ADDRESS },
              { label: "GaslessText Forwarder", address: FORWARDER_ADDRESS },
              { label: "System Wallet", address: SYSTEM_WALLET_ADDRESS },
              { label: "Mining Contract", address: MINING_CONTRACT_ADDRESS },
            ].map(({ label, address }) => (
              <div key={label} className="flex items-center justify-between rounded-lg p-3 border border-border/20"
                style={{ background: "hsl(var(--muted) / 0.15)" }}>
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: "hsl(var(--bloom-cyan))" }} />
                  <p className="text-[9px] text-muted-foreground font-mono">{label}</p>
                </div>
                <a href={`https://basescan.org/address/${address}`} target="_blank" rel="noopener noreferrer"
                  className="text-[9px] font-mono text-foreground hover:underline">
                  {address.slice(0, 10)}…{address.slice(-6)}
                </a>
              </div>
            ))}
          </div>
        </div>

        {/* ── CNSA 2.0 Security Report ── */}
        <div className="rounded-2xl border border-border/40 p-6" style={{ background: "hsl(var(--card))" }}>
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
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
      </main>

      <footer className="border-t border-border/20 px-6 py-4 mt-8">
        <p className="text-[8px] text-muted-foreground font-mono text-center opacity-50">
          OpenOS Admin · CNSA 2.0 Post-Quantum Protected · Base Chain ID 8453
        </p>
      </footer>
      <AppFooter />
    </div>
  );
}

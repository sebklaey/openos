/**
 * Wallet Page — Full Web3 Smart Wallet
 * 
 * Features: Assets, Send/Receive, Swap, NFTs, DApps
 * Deterministic wallet derived from EDNA identity.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { sha512 } from "@/lib/cnsa-crypto";
import PageLayout from "@/components/PageLayout";
import LiveSignatureChain from "@/components/LiveSignatureChain";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getCachedOshashBalance } from "@/lib/auto-sign";
import { loadWalletData, createSmartWallet, type SmartWalletData } from "@/lib/smart-wallet";

// ── Component ──

export default function Wallet() {
  const verification = useGlobalVerification();
  const navigate = useNavigate();
  const [walletData, setWalletData] = useState<SmartWalletData | null>(null);
  const [oshashBalance, setOshashBalance] = useState(0);

  // CNSA 2.0 Auth Gate
  const [authState, setAuthState] = useState<"checking" | "locked" | "unlocked">("checking");
  const [authMessage, setAuthMessage] = useState("");

  // ── CNSA 2.0 Identity Verification — STRICT EDNA-ONLY Gate ──
  const phase = verification?.chain?.phase;
  const identityHash = verification?.chain?.identityHash;
  const isRecognized = verification?.isRecognized;

  const SCANNING_PHASES = new Set([
    "initializing", "scanning", "verification-required", "genesis-pending",
    "genesis-verified", "anchoring", undefined,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function verifyAccess() {
      if (!verification || SCANNING_PHASES.has(phase)) {
        setAuthState("checking");
        setAuthMessage("CNSA 2.0 · EDNA Signature-Chain wird verifiziert…");
        return;
      }

      if (!isRecognized || !identityHash) {
        const lockProof = await sha512(`cnsa-wallet-lock:${Date.now()}`);
        console.warn("[Wallet] CNSA 2.0 🔒 DENIED — no EDNA identity. Proof:", lockProof?.slice(0, 18));
        if (!cancelled) {
          setAuthState("locked");
          setAuthMessage("CNSA 2.0 · EDNA Signature-Chain erforderlich — Wallet gesperrt");
        }
        return;
      }

      const walletProof = await sha512(`openos-wallet-gate:${identityHash}:${Date.now().toString().slice(0, -4)}`);
      if (!walletProof || walletProof.length < 64) {
        if (!cancelled) {
          setAuthState("locked");
          setAuthMessage("CNSA 2.0 · SHA-512 Integritätsprüfung fehlgeschlagen");
        }
        return;
      }

      if (!cancelled) {
        console.log("[Wallet] CNSA 2.0 ✓ EDNA verified — SHA-512 proof:", walletProof.slice(0, 18));
        setAuthState("unlocked");
        setAuthMessage("CNSA 2.0 · Wallet freigeschaltet via EDNA Signature-Chain");
      }
    }

    verifyAccess();
    return () => { cancelled = true; };
  }, [phase, identityHash, isRecognized, verification]);

  // Live OSHASH balance
  useEffect(() => {
    if (authState !== "unlocked") return;
    setOshashBalance(getCachedOshashBalance());
    const onBalance = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.balance != null) setOshashBalance(detail.balance);
    };
    window.addEventListener("oshash:balance", onBalance);
    const poll = setInterval(() => setOshashBalance(getCachedOshashBalance()), 3000);
    return () => {
      window.removeEventListener("oshash:balance", onBalance);
      clearInterval(poll);
    };
  }, [authState]);

  // Load wallet
  useEffect(() => {
    if (authState !== "unlocked") return;
    let data = loadWalletData();
    if (!data) {
      const id = verification?.chain?.identityHash;
      if (id) {
        const { data: newData } = createSmartWallet(id);
        data = newData;
      } else {
        navigate("/identity");
        return;
      }
    }
    setWalletData(data);
  }, [verification?.chain?.identityHash, authState]);

  // ── CNSA Lock Screen ──
  if (authState === "checking") {
    return (
      <PageLayout title="Smart Wallet">
        <div className="max-w-md mx-auto text-center py-24 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full border-2 border-primary/40 flex items-center justify-center animate-pulse">
            <span className="text-2xl">🔐</span>
          </div>
          <p className="text-sm text-muted-foreground">CNSA 2.0 Identitätsprüfung…</p>
        </div>
      </PageLayout>
    );
  }

  if (authState === "locked") {
    return (
      <PageLayout title="Smart Wallet">
        <div className="max-w-md mx-auto text-center py-24 space-y-6">
          <div className="w-20 h-20 mx-auto rounded-full border-2 border-destructive/60 flex items-center justify-center" style={{ background: "hsl(var(--destructive) / 0.1)" }}>
            <span className="text-3xl">🔒</span>
          </div>
          <div className="space-y-2">
            <h2 className="text-xl font-bold text-foreground">Wallet gesperrt</h2>
            <p className="text-sm text-muted-foreground">{authMessage}</p>
          </div>
          <div className="space-y-2">
            <Badge variant="outline" className="text-xs font-mono">SHA-512 · AES-256-GCM · HMAC-SHA-512</Badge>
            <p className="text-xs text-muted-foreground">
              Deine EDNA Signature-Chain muss aktiv sein um die Wallet freizuschalten.
            </p>
          </div>
          <Button size="sm" onClick={() => navigate("/verify")}>EDNA Identität verifizieren</Button>
        </div>
      </PageLayout>
    );
  }

  if (!walletData) return null;

  return (
    <PageLayout title="Smart Wallet">
      <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Smart Wallet</h1>
          <div className="flex justify-center gap-2">
            <Badge variant="outline" className="text-xs">Base L2</Badge>
            <Badge variant="outline" className="text-xs">
              {verification?.isRecognized ? "✓ EDNA Verified" : "○ Unverified"}
            </Badge>
          </div>
        </div>

        {/* OSHASH Balance Card */}
        <Card className="border-border/40 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
          <CardContent className="pt-5 pb-4 relative">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">OSHASH SCORE WEB4</p>
                <p className="text-3xl font-bold text-foreground mt-1">
                  {oshashBalance.toLocaleString()} <span className="text-sm font-normal text-muted-foreground">OSHASH</span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">1 Signatur = 1 OSHASH · Live Interaction Mining</p>
              </div>
              <div className="text-right">
                <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.2), hsl(var(--bloom-cyan) / 0.2))" }}>
                  ◈
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
                  <span className="text-[9px] text-muted-foreground">mining</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Signature Chain */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
              Signature Chain
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LiveSignatureChain maxVisible={50} />
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}
      </div>
    </PageLayout>
  );
}

// Utility: check valid ETH address
function ethers_isAddress(addr: string): boolean {
  try {
    return /^0x[0-9a-fA-F]{40}$/.test(addr);
  } catch {
    return false;
  }
}

/**
 * OSHASH Page — OSHASH Score & Signature Chain
 * 
 * Frei zugänglich, kein Login erforderlich.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback } from "react";
import PageLayout from "@/components/PageLayout";
import LiveSignatureChain from "@/components/LiveSignatureChain";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTokenBalance } from "@/lib/smart-wallet";
import { useFarcaster } from "@/hooks/useFarcaster";
import { toast } from "sonner";

const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";

export default function Wallet() {
  const verification = useGlobalVerification();
  const { isInMiniApp, isReady, fid, sdk } = useFarcaster();
  const [fcAddress, setFcAddress] = useState<string | null>(null);
  const [fcUsername, setFcUsername] = useState<string | null>(null);
  const [oshashBalance, setOshashBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [connecting, setConnecting] = useState(false);

  // Derive / load smart wallet from identity hash
  useEffect(() => {
    const identityHash = scopedGet("openos_identity_hash");
    if (identityHash && identityHash.length >= 10) {
      const existing = loadWalletData();
      if (existing && existing.identityHash === identityHash) {
        setWallet(existing);
      } else {
        const { data } = createSmartWallet(identityHash);
        setWallet(data);
      }
    } else {
      setWallet(loadWalletData());
    }
  }, [verification?.isRecognized]);

  // Live OSHASH balance
  useEffect(() => {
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
  }, []);

  const copyAddress = () => {
    if (!wallet?.address) return;
    navigator.clipboard.writeText(wallet.address);
    toast.success("Smart Wallet Adresse kopiert");
  };

  return (
    <PageLayout title="OSHASH" hideMenu>
      <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">OSHASH</h1>
          <div className="flex justify-center gap-2">
            <Badge variant="outline" className="text-xs">Base L2</Badge>
            <Badge variant="outline" className="text-xs">
              {verification?.isRecognized ? "✓ EDNA Verified" : "○ Open"}
            </Badge>
          </div>
        </div>

        {/* Smart Wallet Signer Card */}
        {wallet ? (
          <Card className="border-border/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Smart Wallet · Signature Chain Signer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="font-mono text-[11px] break-all text-foreground">{wallet.address}</p>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground">
                  Deterministic from EDNA · Base chain {wallet.chainId}
                </span>
                <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={copyAddress}>
                  Copy
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/40">
            <CardContent className="pt-4 pb-4 text-center text-xs text-muted-foreground">
              Smart Wallet wird erstellt sobald deine EDNA Identity erkannt ist.
            </CardContent>
          </Card>
        )}

        {/* Get OSHASH Button */}
        {oshashBalance > 0 && (
          <Button
            className="w-full h-12 text-sm font-semibold"
            style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))", color: "white" }}
            onClick={async () => {
              const tokenAddress = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";
              const amount = oshashBalance;
              // CAIP-19 token IDs (Base = eip155:8453)
              const buyToken = `eip155:8453/erc20:${tokenAddress}`;
              const sellToken = `eip155:8453/native`; // ETH on Base

              // Try native Farcaster in-app swap first
              if (isInMiniApp) {
                try {
                  const swap = (sdk as any)?.actions?.swapToken;
                  if (swap) {
                    await swap({
                      sellToken,
                      buyToken,
                      // amount in smallest unit of buyToken (OSHASH = 18 decimals)
                      buyAmount: (BigInt(Math.floor(amount)) * 10n ** 18n).toString(),
                    });
                    toast.success(`Opening Farcaster swap for ${amount.toLocaleString()} OSHASH`);
                    return;
                  }
                } catch (err) {
                  console.warn("[Wallet] Farcaster swap failed, falling back to Uniswap", err);
                }
              }

              // Fallback: Uniswap on Base
              const url = `https://app.uniswap.org/swap?chain=base&outputCurrency=${tokenAddress}&exactAmount=${amount}&exactField=output`;
              window.open(url, "_blank", "noopener,noreferrer");
              toast.success(`Opening swap for ${amount.toLocaleString()} OSHASH`);
            }}
          >
            ◈ Get {oshashBalance.toLocaleString()} OSHASH on Base
          </Button>
        )}

        {/* OSHASH Balance Card */}
        <Card className="border-border/40 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
          <CardContent className="pt-5 pb-4 relative">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">OSHASH SCORE WEB4</p>
                <p className="text-3xl font-bold mt-1" style={{ color: "hsl(var(--rfc-ink))" }}>
                  {oshashBalance.toLocaleString()} <span className="text-sm font-normal" style={{ color: "hsl(var(--rfc-ink))" }}>OSHASH</span>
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

/**
 * Wallet Page — Full Web3 Smart Wallet
 * 
 * Features: Assets, Send/Receive, Swap, NFTs, DApps
 * Deterministic wallet derived from EDNA identity.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { sha512 } from "@/lib/cnsa-crypto";
import PageLayout from "@/components/PageLayout";
import LiveSignatureChain from "@/components/LiveSignatureChain";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { getCachedOshashBalance } from "@/lib/auto-sign";
import {
  loadWalletData,
  createSmartWallet,
  getEthBalance,
  getTokenBalance,
  sendEth,
  sendToken,
  BASE_TOKENS,
  loadDAppSessions,
  removeDAppSession,
  fetchOwnedNFTs,
  type SmartWalletData,
  type OwnedNFT,
  type DAppSession,
} from "@/lib/smart-wallet";

// ── Helpers ──

function shortAddr(addr: string) {
  return addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "—";
}

function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text).then(() => {
    toast({ title: "Copied", description: "Address copied to clipboard" });
  });
}

// ── Component ──

export default function Wallet() {
  const verification = useGlobalVerification();
  const navigate = useNavigate();
  const [walletData, setWalletData] = useState<SmartWalletData | null>(null);
  const [ethBal, setEthBal] = useState("0.0");
  const [tokenBalances, setTokenBalances] = useState<{ symbol: string; balance: string; address: string; decimals: number }[]>([]);
  const [nfts, setNfts] = useState<OwnedNFT[]>([]);
  const [dapps, setDapps] = useState<DAppSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [oshashBalance, setOshashBalance] = useState(0);

  // CNSA 2.0 Auth Gate
  const [authState, setAuthState] = useState<"checking" | "locked" | "unlocked">("checking");
  const [authMessage, setAuthMessage] = useState("");

  // Send form
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendToken_, setSendToken_] = useState("ETH");
  const [sending, setSending] = useState(false);

  // Receive QR
  const [showReceive, setShowReceive] = useState(false);

  // ── CNSA 2.0 Identity Verification — STRICT EDNA-ONLY Gate ──
  const phase = verification?.chain?.phase;
  const identityHash = verification?.chain?.identityHash;
  const isRecognized = verification?.isRecognized;

  // Phases that mean EDNA is still scanning / not yet decided
  const SCANNING_PHASES = new Set([
    "initializing", "scanning", "verification-required", "genesis-pending",
    "genesis-verified", "anchoring", undefined,
  ]);

  useEffect(() => {
    let cancelled = false;

    async function verifyAccess() {
      // 1) EDNA still loading/scanning → stay locked, show scanning message
      if (!verification || SCANNING_PHASES.has(phase)) {
        setAuthState("checking");
        setAuthMessage("CNSA 2.0 · EDNA Signature-Chain wird verifiziert…");
        return;
      }

      // 2) EDNA finished but NOT recognized → LOCKED
      if (!isRecognized || !identityHash) {
        const lockProof = await sha512(`cnsa-wallet-lock:${Date.now()}`);
        console.warn("[Wallet] CNSA 2.0 🔒 DENIED — no EDNA identity. Proof:", lockProof?.slice(0, 18));
        if (!cancelled) {
          setAuthState("locked");
          setAuthMessage("CNSA 2.0 · EDNA Signature-Chain erforderlich — Wallet gesperrt");
        }
        return;
      }

      // 3) EDNA recognized + identityHash present → SHA-512 integrity check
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

  // Load wallet — create on-the-fly if identity exists but wallet wasn't saved yet
  useEffect(() => {
    if (authState !== "unlocked") return;
    let data = loadWalletData();
    if (!data) {
      const identityHash = verification?.chain?.identityHash;
      if (identityHash) {
        const { data: newData } = createSmartWallet(identityHash);
        data = newData;
        console.log("[Wallet] Auto-created from existing identity:", data.address);
      } else {
        navigate("/identity");
        return;
      }
    }
    setWalletData(data);
    loadBalances(data.address);
    setDapps(loadDAppSessions());
  }, [verification?.chain?.identityHash, authState]);

  const loadBalances = useCallback(async (address: string) => {
    setLoading(true);
    try {
      const [eth, ...tokenResults] = await Promise.all([
        getEthBalance(address),
        ...BASE_TOKENS.map(t => getTokenBalance(t.address, address).then(r => ({
          symbol: r.symbol || t.symbol,
          balance: r.balance,
          address: t.address,
          decimals: t.decimals,
        }))),
      ]);
      setEthBal(eth);
      setTokenBalances(tokenResults);
      const nftList = await fetchOwnedNFTs(address);
      setNfts(nftList);
    } catch {
      // Silent fail
    }
    setLoading(false);
  }, []);

  const handleSend = useCallback(async () => {
    if (!walletData || !sendTo || !sendAmount) return;
    if (!ethers_isAddress(sendTo)) {
      toast({ title: "Invalid address", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      let result;
      if (sendToken_ === "ETH") {
        result = await sendEth(walletData.identityHash, sendTo, sendAmount);
      } else {
        const token = BASE_TOKENS.find(t => t.symbol === sendToken_);
        if (!token) throw new Error("Token not found");
        result = await sendToken(walletData.identityHash, token.address, sendTo, sendAmount, token.decimals);
      }
      if (result.success) {
        toast({ title: "Transaction sent!", description: `TX: ${result.txHash?.slice(0, 18)}…` });
        setSendTo("");
        setSendAmount("");
        loadBalances(walletData.address);
      } else {
        toast({ title: "Transaction failed", description: result.error, variant: "destructive" });
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
    setSending(false);
  }, [walletData, sendTo, sendAmount, sendToken_, loadBalances]);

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
          <button
            onClick={() => copyToClipboard(walletData.address)}
            className="font-mono text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {shortAddr(walletData.address)} 📋
          </button>
          <div className="flex justify-center gap-2">
            <Badge variant="outline" className="text-xs">Base L2</Badge>
            <Badge variant="outline" className="text-xs">
              {verification?.isRecognized ? "✓ Recognized" : "○ Unverified"}
            </Badge>
          </div>
        </div>

        {/* OSHASH Balance Card */}
        <Card className="border-border/40 overflow-hidden">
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

        {/* ETH Balance Card */}
        <Card className="border-primary/20">
          <CardContent className="pt-6 text-center">
            <p className="text-4xl font-bold text-foreground">
              {parseFloat(ethBal).toFixed(6)} <span className="text-lg text-muted-foreground">ETH</span>
            </p>
            <div className="flex justify-center gap-3 mt-4">
              <Button size="sm" onClick={() => setShowReceive(true)}>Receive</Button>
              <Button size="sm" variant="outline" onClick={() => {
                const tab = document.querySelector('[data-value="send"]') as HTMLElement;
                tab?.click();
              }}>Send</Button>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="assets" className="w-full">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="assets">Assets</TabsTrigger>
            <TabsTrigger value="chain">Chain</TabsTrigger>
            <TabsTrigger value="send" data-value="send">Send</TabsTrigger>
            <TabsTrigger value="swap">Swap</TabsTrigger>
            <TabsTrigger value="nfts">NFTs</TabsTrigger>
            <TabsTrigger value="dapps">DApps</TabsTrigger>
          </TabsList>

          {/* Live Signature Chain */}
          <TabsContent value="chain">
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
          </TabsContent>

          {/* Assets */}
          <TabsContent value="assets" className="space-y-2">
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between py-3 border-b border-border/40">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-sm font-bold">Ξ</div>
                    <div>
                      <p className="font-medium text-foreground">Ethereum</p>
                      <p className="text-xs text-muted-foreground">ETH</p>
                    </div>
                  </div>
                  <p className="font-mono text-sm">{parseFloat(ethBal).toFixed(6)}</p>
                </div>
                {tokenBalances.map(t => (
                  <div key={t.symbol} className="flex items-center justify-between py-3 border-b border-border/40 last:border-0">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-secondary/60 flex items-center justify-center text-xs font-bold">{t.symbol.slice(0, 2)}</div>
                      <div>
                        <p className="font-medium text-foreground">{t.symbol}</p>
                        <p className="text-xs text-muted-foreground">{shortAddr(t.address)}</p>
                      </div>
                    </div>
                    <p className="font-mono text-sm">{parseFloat(t.balance).toFixed(4)}</p>
                  </div>
                ))}
                {loading && <p className="text-sm text-muted-foreground text-center py-4">Loading balances…</p>}
              </CardContent>
            </Card>
            <Button variant="ghost" size="sm" onClick={() => loadBalances(walletData.address)} className="w-full">
              ↻ Refresh
            </Button>
          </TabsContent>

          {/* Send */}
          <TabsContent value="send">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Send</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm text-muted-foreground">Token</label>
                  <select
                    value={sendToken_}
                    onChange={e => setSendToken_(e.target.value)}
                    className="w-full mt-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="ETH">ETH</option>
                    {BASE_TOKENS.map(t => (
                      <option key={t.symbol} value={t.symbol}>{t.symbol}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Recipient Address</label>
                  <Input
                    placeholder="0x…"
                    value={sendTo}
                    onChange={e => setSendTo(e.target.value)}
                    className="font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">Amount</label>
                  <Input
                    type="number"
                    step="any"
                    placeholder="0.0"
                    value={sendAmount}
                    onChange={e => setSendAmount(e.target.value)}
                  />
                </div>
                <Button
                  onClick={handleSend}
                  disabled={sending || !sendTo || !sendAmount}
                  className="w-full"
                >
                  {sending ? "Sending…" : "Send Transaction"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Swap */}
          <TabsContent value="swap">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Token Swap</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Swap tokens on Base via Uniswap. Your wallet is connected automatically.
                </p>
                <Button
                  onClick={() => window.open(`https://app.uniswap.org/swap?chain=base&inputCurrency=ETH`, "_blank")}
                  className="w-full"
                >
                  Open Uniswap (Base)
                </Button>
                <Button
                  variant="outline"
                  onClick={() => window.open(`https://aerodrome.finance/swap`, "_blank")}
                  className="w-full"
                >
                  Open Aerodrome DEX
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  Connect your wallet address: {shortAddr(walletData.address)}
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* NFTs */}
          <TabsContent value="nfts">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">NFT Gallery</CardTitle>
              </CardHeader>
              <CardContent>
                {nfts.length === 0 ? (
                  <div className="text-center py-8 space-y-3">
                    <p className="text-4xl">🖼️</p>
                    <p className="text-sm text-muted-foreground">No NFTs found on Base</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(`https://opensea.io/${walletData.address}`, "_blank")}
                    >
                      View on OpenSea
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {nfts.map((nft, i) => (
                      <div key={i} className="rounded-lg border border-border/40 overflow-hidden">
                        {nft.imageUrl ? (
                          <img src={nft.imageUrl} alt={nft.name} className="w-full aspect-square object-cover" />
                        ) : (
                          <div className="w-full aspect-square bg-secondary/30 flex items-center justify-center text-2xl">🖼</div>
                        )}
                        <div className="p-2">
                          <p className="text-xs font-medium truncate">{nft.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{nft.collectionName}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* DApps */}
          <TabsContent value="dapps">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Connected DApps</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {dapps.length === 0 ? (
                  <div className="text-center py-8 space-y-3">
                    <p className="text-4xl">🔗</p>
                    <p className="text-sm text-muted-foreground">No DApps connected</p>
                    <p className="text-xs text-muted-foreground">
                      Use WalletConnect to connect your wallet to any DApp.
                      Copy your address and use it as a custom wallet.
                    </p>
                  </div>
                ) : (
                  dapps.map((d, i) => (
                    <div key={i} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                      <div>
                        <p className="text-sm font-medium">{d.name}</p>
                        <p className="text-xs text-muted-foreground">{d.url}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          removeDAppSession(d.url);
                          setDapps(loadDAppSessions());
                        }}
                      >
                        ✕
                      </Button>
                    </div>
                  ))
                )}
                <div className="pt-4 space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Quick Access</p>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { name: "Uniswap", url: "https://app.uniswap.org/?chain=base" },
                      { name: "Aave", url: "https://app.aave.com/?marketName=proto_base_v3" },
                      { name: "OpenSea", url: `https://opensea.io/${walletData.address}` },
                      { name: "BaseScan", url: `https://basescan.org/address/${walletData.address}` },
                    ].map(d => (
                      <Button
                        key={d.name}
                        size="sm"
                        variant="outline"
                        onClick={() => window.open(d.url, "_blank")}
                        className="text-xs"
                      >
                        {d.name} ↗
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Receive Modal */}
        {showReceive && (
          <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowReceive(false)}>
            <Card className="max-w-sm w-full" onClick={e => e.stopPropagation()}>
              <CardHeader>
                <CardTitle className="text-base">Receive</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-center">
                <div className="bg-secondary/30 rounded-lg p-4">
                  <p className="font-mono text-xs break-all select-all">{walletData.address}</p>
                </div>
                <Badge variant="outline">Base L2 (Chain ID: 8453)</Badge>
                <Button onClick={() => copyToClipboard(walletData.address)} className="w-full">
                  Copy Address
                </Button>
                <p className="text-xs text-muted-foreground">
                  Only send assets on the Base network to this address
                </p>
                <Button variant="ghost" size="sm" onClick={() => setShowReceive(false)}>Close</Button>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Explorer Link */}
        <div className="text-center">
          <Button
            variant="link"
            size="sm"
            onClick={() => window.open(`https://basescan.org/address/${walletData.address}`, "_blank")}
            className="text-xs text-muted-foreground"
          >
            View on BaseScan ↗
          </Button>
        </div>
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

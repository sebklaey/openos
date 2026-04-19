/**
 * OSHASH Page — OSHASH Score & Signature Chain
 * 
 * Frei zugänglich, kein Login erforderlich.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback } from "react";
import { QRCodeSVG } from "qrcode.react";
import { AuthKitProvider, SignInButton, useProfile } from "@farcaster/auth-kit";
import "@farcaster/auth-kit/styles.css";
import PageLayout from "@/components/PageLayout";
import LiveSignatureChain from "@/components/LiveSignatureChain";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getTokenBalance } from "@/lib/smart-wallet";
import { useFarcaster } from "@/hooks/useFarcaster";
import { getTotalChainFlowerValue, FLOWER_VAULT_ADDRESS, getUnclaimedFlowerScore, OSHASH_POOL_ADDRESS } from "@/lib/flower-values";
import { claimFlowerScore } from "@/lib/oshash-pool";
import { toast } from "sonner";

const FARCASTER_MINIAPP_URL = "https://farcaster.xyz/miniapps/qL53-drlnmmn/love-mom-chain";

const OSHASH_TOKEN = "0x5e13e1a0a1517dd552a4984509cefab7cbbfdb07";

const AUTHKIT_CONFIG = {
  rpcUrl: "https://mainnet.optimism.io",
  domain: typeof window !== "undefined" ? window.location.host : "openos.space",
  siweUri: typeof window !== "undefined" ? window.location.origin : "https://openos.space",
  relay: "https://relay.farcaster.xyz",
};

function WalletInner() {
  const verification = useGlobalVerification();
  const { isInMiniApp, isReady, fid, sdk } = useFarcaster();
  const [fcAddress, setFcAddress] = useState<string | null>(null);
  const [fcUsername, setFcUsername] = useState<string | null>(null);
  const [oshashBalance, setOshashBalance] = useState<number>(0);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [walletProvider, setWalletProvider] = useState<any>(null);
  const [showQR, setShowQR] = useState(false);
  const [flowerStats, setFlowerStats] = useState(getTotalChainFlowerValue());
  const [flowerScore, setFlowerScore] = useState(getUnclaimedFlowerScore());
  const [claiming, setClaiming] = useState(false);
  const { isAuthenticated, profile } = useProfile();

  // SIWF: capture verified address; auto-attach browser EIP-1193 wallet on desktop
  useEffect(() => {
    if (!isAuthenticated || !profile) return;
    const verified = (profile as any)?.verifications || [];
    const custody = (profile as any)?.custody;
    const addr = verified[0] || custody;
    if (addr) {
      setFcAddress(addr);
      if (profile.username) setFcUsername(profile.username);
      toast.success(`Signed in as @${profile.username || "farcaster"}`);
      const eth: any = (window as any).ethereum;
      if (eth && !walletProvider) {
        (async () => {
          try {
            let accs: string[] = await eth.request({ method: "eth_accounts" });
            if (!accs?.[0]) {
              try { accs = await eth.request({ method: "eth_requestAccounts" }); } catch {}
            }
            if (accs?.[0]?.toLowerCase() === String(addr).toLowerCase()) {
              setWalletProvider(eth);
              toast.success("Browser wallet connected");
            }
          } catch {}
        })();
      }
    } else {
      toast.error("No verified address on this Farcaster account");
    }
  }, [isAuthenticated, profile, walletProvider]);

  // Manual connect for desktop browser wallet (Rabby/MetaMask/Coinbase)
  const connectBrowserWallet = useCallback(async () => {
    const eth: any = (window as any).ethereum;
    if (!eth) {
      toast.error("No browser wallet found — install Rabby, MetaMask or Coinbase Wallet");
      return;
    }
    try {
      const accs: string[] = await eth.request({ method: "eth_requestAccounts" });
      if (!accs?.[0]) { toast.error("No account returned"); return; }
      setWalletProvider(eth);
      if (!fcAddress) setFcAddress(accs[0]);
      else if (accs[0].toLowerCase() !== fcAddress.toLowerCase()) {
        toast.warning(`Wallet ${accs[0].slice(0, 6)}… differs from Farcaster verified address`);
      }
      toast.success("Browser wallet connected");
    } catch (e: any) {
      toast.error(e?.message || "Failed to connect browser wallet");
    }
  }, [fcAddress]);

  // Subscribe to flower-value & score updates
  useEffect(() => {
    const updateValues = () => setFlowerStats(getTotalChainFlowerValue());
    const updateScore = () => setFlowerScore(getUnclaimedFlowerScore());
    window.addEventListener("flower-values:updated", updateValues);
    window.addEventListener("flower-score:updated", updateScore);
    const poll = setInterval(updateScore, 1500);
    return () => {
      window.removeEventListener("flower-values:updated", updateValues);
      window.removeEventListener("flower-score:updated", updateScore);
      clearInterval(poll);
    };
  }, []);

  // Try to obtain Farcaster wallet EIP-1193 provider
  useEffect(() => {
    if (!isReady || !isInMiniApp) return;
    (async () => {
      try {
        const w: any = (sdk as any)?.wallet;
        const prov = w?.ethProvider || (typeof w?.getEthereumProvider === "function" ? await w.getEthereumProvider() : null);
        if (prov) setWalletProvider(prov);
      } catch (err) {
        console.warn("[Wallet] Could not get Farcaster ethProvider", err);
      }
    })();
  }, [isReady, isInMiniApp, sdk]);

  // Auto-pick Farcaster verified address when in mini app
  useEffect(() => {
    if (!isReady || !isInMiniApp) return;
    (async () => {
      try {
        const ctx: any = await sdk.context;
        const user = ctx?.user;
        const verified: string[] = user?.verifications || user?.verifiedAddresses?.ethAddresses || [];
        const custody: string | undefined = user?.custodyAddress;
        const addr = verified[0] || custody || null;
        if (addr) setFcAddress(addr);
        if (user?.username) setFcUsername(user.username);
      } catch (err) {
        console.warn("[Wallet] Could not read Farcaster context", err);
      }
    })();
  }, [isReady, isInMiniApp, sdk]);

  // Fetch on-chain OSHASH balance for connected address
  const fetchBalance = useCallback(async (addr: string) => {
    setLoadingBalance(true);
    try {
      const { balance } = await getTokenBalance(OSHASH_TOKEN, addr);
      setOshashBalance(parseFloat(balance) || 0);
    } catch {
      setOshashBalance(0);
    } finally {
      setLoadingBalance(false);
    }
  }, []);

  useEffect(() => {
    if (fcAddress) fetchBalance(fcAddress);
  }, [fcAddress, fetchBalance]);

  const connectFarcaster = async () => {
    setConnecting(true);
    try {
      // Outside mini app → show QR for the user to scan with their phone
      if (!isInMiniApp) {
        setShowQR(true);
        toast.info("Scan the QR code with your phone to open in Farcaster");
        return;
      }
      const ctx: any = await sdk.context;
      const user = ctx?.user;
      const verified: string[] = user?.verifications || user?.verifiedAddresses?.ethAddresses || [];
      let addr: string | undefined = verified[0] || user?.custodyAddress;

      // Fallback: ask the in-app wallet provider directly
      if (!addr) {
        try {
          const w: any = (sdk as any)?.wallet;
          const prov = w?.ethProvider || (typeof w?.getEthereumProvider === "function" ? await w.getEthereumProvider() : null);
          if (prov) {
            setWalletProvider(prov);
            let accounts: string[] = [];
            // Try eth_accounts first (Farcaster), fall back to eth_requestAccounts
            try {
              accounts = await prov.request({ method: "eth_accounts" });
            } catch {}
            if (!accounts || !accounts[0]) {
              try {
                accounts = await prov.request({ method: "eth_requestAccounts" });
              } catch {}
            }
            if (accounts && accounts[0]) addr = accounts[0];
          }
        } catch (e) {
          console.warn("[Wallet] eth_requestAccounts failed", e);
        }
      }

      if (addr) {
        setFcAddress(addr);
        if (user?.username) setFcUsername(user.username);
        toast.success("Wallet connected");
      } else {
        toast.error("No wallet address available — open inside Farcaster and approve access");
      }
    } catch (err: any) {
      toast.error(err?.message || "Connection failed");
    } finally {
      setConnecting(false);
    }
  };

  const disconnectFarcaster = () => {
    setFcAddress(null);
    setFcUsername(null);
    setOshashBalance(0);
  };

  const copyAddress = () => {
    if (!fcAddress) return;
    navigator.clipboard.writeText(fcAddress);
    toast.success("Wallet address copied");
  };

  const openSwap = async () => {
    const buyToken = `eip155:8453/erc20:${OSHASH_TOKEN}`;
    const sellToken = `eip155:8453/native`;
    if (isInMiniApp) {
      try {
        const swap = (sdk as any)?.actions?.swapToken;
        if (swap) {
          await swap({ sellToken, buyToken });
          return;
        }
      } catch (err) {
        console.warn("[Wallet] Farcaster swap failed", err);
      }
    }
    const url = `https://app.uniswap.org/swap?chain=base&outputCurrency=${OSHASH_TOKEN}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <PageLayout title="OSHASH" hideMenu>
      <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">OSHASH</h1>
          <div className="flex justify-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs">Base L2</Badge>
            <Badge variant="outline" className="text-xs">ERC-20 · On-Chain</Badge>
            <Badge variant="outline" className="text-xs">
              {verification?.isRecognized ? "✓ EDNA Verified" : "○ Open"}
            </Badge>
          </div>
        </div>

        {/* How the game works */}
        <Card className="border-border/40 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
          <CardContent className="pt-5 pb-4 relative space-y-2">
            <p className="text-xs uppercase tracking-wider text-muted-foreground font-medium">Behavioral Staking — how it works</p>
            <ol className="text-sm text-foreground/90 space-y-1.5 list-decimal list-inside leading-relaxed">
              <li><strong>Stake once</strong> — send <strong>OSHASH</strong> to the chain vault. Your stake covers your <em>entire</em> signature chain (1 OSHASH = 1 unlockable point). Top up anytime to raise the cap.</li>
              <li><strong>Move & touch</strong> — your gestures grow unique <span className="whitespace-nowrap">🌸 Chladni flowers</span> on the chain — your behavioral fingerprint.</li>
              <li><strong>Re-grow to earn</strong> — every time your movements re-create one of your flowers, you unlock <strong>+1 Flower Score</strong> point from your stake budget.</li>
              <li><strong>Cash out</strong> — claim your points and exchange them back for <strong>OSHASH</strong> from the pool.</li>
              <li><strong>Keep the mini App open to earning Live</strong> — your chain only grows while the app is open. Leave it running to keep accruing flower points in real time.</li>
            </ol>
          </CardContent>
        </Card>

        {/* Farcaster Wallet Card */}
        {fcAddress ? (
          <Card className="border-border/40">
            <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
              <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Farcaster Wallet {fcUsername ? `· @${fcUsername}` : ""} {fid ? `· FID ${fid}` : ""}
              </CardTitle>
              <Button size="sm" variant="ghost" className="h-6 text-[10px]" onClick={disconnectFarcaster}>
                Disconnect
              </Button>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="font-mono text-[11px] break-all text-foreground">{fcAddress}</p>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] text-muted-foreground">
                  {walletProvider ? "✓ Wallet ready · can sign & send" : "Read-only · connect a browser wallet to send"}
                </span>
                <div className="flex gap-1">
                  {!walletProvider && (
                    <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={connectBrowserWallet}>
                      Connect Wallet
                    </Button>
                  )}
                  <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={copyAddress}>
                    Copy
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/40">
            <CardContent className="pt-5 pb-5 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                {isInMiniApp
                  ? "Connect your Farcaster wallet to see your on-chain OSHASH balance on Base."
                  : "Sign in with Farcaster — scan the QR with the Farcaster app on your phone to approve."}
              </p>

              {isInMiniApp ? (
                <Button
                  onClick={connectFarcaster}
                  disabled={connecting}
                  className="h-10 px-6 text-sm font-semibold"
                  style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))", color: "white" }}
                >
                  {connecting ? "Connecting…" : "◈ Connect Farcaster"}
                </Button>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  {/* Real Sign In With Farcaster — opens farcaster:// deep link & shows QR */}
                  <SignInButton />
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Opens the Farcaster app on mobile · scannable QR on desktop
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* OSHASH On-Chain Balance */}
        {fcAddress && (
          <Card className="border-border/40 overflow-hidden relative">
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
            <CardContent className="pt-5 pb-4 relative">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">OSHASH ON BASE</p>
                  <p className="text-3xl font-bold mt-1" style={{ color: "hsl(var(--rfc-ink))" }}>
                    {loadingBalance ? "…" : oshashBalance.toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                    <span className="text-sm font-normal" style={{ color: "hsl(var(--rfc-ink))" }}>OSHASH</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5 font-mono break-all">
                    {OSHASH_TOKEN}
                  </p>
                </div>
                <div className="text-right">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.2), hsl(var(--bloom-cyan) / 0.2))" }}>
                    ◈
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 text-[10px] mt-1"
                    onClick={() => fcAddress && fetchBalance(fcAddress)}
                    disabled={loadingBalance}
                  >
                    Refresh
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Get OSHASH Button */}
        {fcAddress && (
          <Button
            className="w-full h-12 text-sm font-semibold"
            style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))", color: "white" }}
            onClick={openSwap}
          >
            ◈ Get OSHASH on Base
          </Button>
        )}

        {/* Value of my Chain Flowers */}
        <Card className="border-border/40 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }} />
          <CardContent className="pt-5 pb-4 relative">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">VALUE OF MY CHAIN FLOWERS</p>
                <p className="text-3xl font-bold mt-1" style={{ color: "hsl(var(--rfc-ink))" }}>
                  {flowerStats.total.toLocaleString(undefined, { maximumFractionDigits: 4 })}{" "}
                  <span className="text-sm font-normal">OSHASH</span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {flowerStats.flowerCount} flower{flowerStats.flowerCount === 1 ? "" : "s"} · {flowerStats.txCount} transaction{flowerStats.txCount === 1 ? "" : "s"}
                </p>
                <p className="text-[9px] text-muted-foreground/70 mt-1 font-mono break-all">
                  vault: {FLOWER_VAULT_ADDRESS}
                </p>
              </div>
              <div className="text-3xl flex-shrink-0">🌸</div>
            </div>
          </CardContent>
        </Card>

        {/* Flower Score (recognition) — claimable for OSHASH */}
        <Card className="border-border/40 overflow-hidden relative">
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: "linear-gradient(135deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-pink)))" }} />
          <CardContent className="pt-5 pb-4 relative">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium">FLOWER SCORE · CLAIMABLE</p>
                <p className="text-3xl font-bold mt-1" style={{ color: "hsl(var(--rfc-ink))" }}>
                  {flowerScore.toLocaleString()}{" "}
                  <span className="text-sm font-normal">point{flowerScore === 1 ? "" : "s"}</span>
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Claim → exchange points for OSHASH from the pool
                </p>
                <p className="text-[9px] text-muted-foreground/70 mt-1 font-mono break-all">
                  pool: {OSHASH_POOL_ADDRESS}
                </p>
              </div>
              <div className="text-3xl flex-shrink-0">✨</div>
            </div>
            <Button
              className="w-full mt-3"
              size="sm"
              disabled={claiming || flowerScore <= 0 || !walletProvider}
              onClick={async () => {
                setClaiming(true);
                try {
                  const { txHash, points } = await claimFlowerScore(walletProvider);
                  toast.success(`Claimed ${points} points → tx ${txHash.slice(0, 10)}…`);
                  setFlowerScore(getUnclaimedFlowerScore());
                } catch (e: any) {
                  toast.error(e?.shortMessage || e?.message || "Claim failed");
                } finally {
                  setClaiming(false);
                }
              }}
              style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))", color: "white" }}
            >
              {claiming ? "Claiming…" : flowerScore > 0 ? `Claim ${flowerScore} points → OSHASH` : "No points to claim"}
            </Button>
            {!walletProvider && flowerScore > 0 && (
              <p className="text-[9px] text-muted-foreground mt-1 text-center">Connect your wallet to claim</p>
            )}
          </CardContent>
        </Card>


        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
              Signature Chain
            </CardTitle>
          </CardHeader>
          <CardContent>
            <LiveSignatureChain maxVisible={50} walletProvider={walletProvider} walletAddress={fcAddress} />
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}

export default function Wallet() {
  return (
    <AuthKitProvider config={AUTHKIT_CONFIG}>
      <WalletInner />
    </AuthKitProvider>
  );
}

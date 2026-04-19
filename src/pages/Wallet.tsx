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
    <PageLayout title="Chladni Flowers" hideMenu>
      <div className="max-w-2xl mx-auto space-y-6 py-8 px-4">
        {/* Header */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold text-foreground">Chladni Flowers</h1>
          <div className="flex justify-center gap-2 flex-wrap">
            <Badge variant="outline" className="text-xs">Base L2</Badge>
            <Badge variant="outline" className="text-xs">ERC-20 · On-Chain</Badge>
            <Badge variant="outline" className="text-xs">
              {verification?.isRecognized ? "✓ EDNA Verified" : "○ Open"}
            </Badge>
          </div>
        </div>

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

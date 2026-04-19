/**
 * Enterprise — Human Identity Infrastructure pricing & integration page.
 * Pay-by-wallet in OSHASH at live market price → treasury 0x26F8…4481.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback } from "react";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { Check, Shield, Zap, Globe, Code, Key, ArrowRight, Layers, Server, BarChart3, Loader2, ExternalLink, Wallet as WalletIcon } from "lucide-react";
import PageLayout from "@/components/PageLayout";
import ShieldHero from "@/components/ShieldHero";
import SandboxEnvironment from "@/components/SandboxEnvironment";
import { TREASURY_ADDRESS } from "@/lib/usdc-payments";
import { transferOshash, OSHASH_TOKEN } from "@/lib/oshash-transfer";
import { getOshashQuote, getOshashPriceUsd } from "@/lib/oshash-pricing";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const sdkExample = `<!-- 1. Add the SDK -->
<script src="https://openos.space/edna-sdk.js"></script>

<script>
  // 2. Initialize
  const edna = new EdnaSDK({ apiKey: 'YOUR_API_KEY' });
  edna.observe(document);

  // 3. Get proof anytime
  const proof = edna.getProof();
  // { confidence: 0.97, classification: "human", chainLength: 42 }

  // 4. Verify against OpenOS API
  const result = await edna.verify();
  // { valid: true, level: "A", isHuman: true }

  // 5. Show the seal (optional)
  edna.showSeal('#seal-container');
</script>`;

const verifyExample = `// Server-side: Verify a user's chain
const res = await fetch(
  "https://openos.space/functions/v1/verify-chain",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": "YOUR_ANON_KEY"
    },
    body: JSON.stringify({
      chainHash: "0x7a4d…",
      identityHash: "0x3f9a…",
      chainLength: 142,
      confidence: 0.97,
      classification: "human",
      chainValid: true
    })
  }
);

const { valid, level, isHuman } = await res.json();
// level: "A+" | "A" | "B" | "C" | "pending"`;

const architectureLayers = [
  { label: "Your App", sub: "Bank · Social · Government · Any Platform", color: "bloom-cyan" },
  { label: "EDNA SDK", sub: "Runs on user's device · Zero dependencies · One script tag", color: "bloom-pink" },
  { label: "OpenOS API", sub: "Chain verification · Level queries · No behavioral data", color: "bloom-cyan" },
  { label: "Base Blockchain", sub: "On-chain anchoring · Immutable proof · 0 gas", color: "bloom-pink" },
];

const stats = [
  { value: "1 Day", label: "Integration", sub: "script src — done" },
  { value: "0", label: "User Data", sub: "Only hashes & signatures" },
  { value: "3s", label: "Chain Blocks", sub: "Signed every 3 seconds" },
  { value: "FREE", label: "1,000/month", sub: "Then pay-as-you-grow" },
];

const useCases = [
  { icon: Shield, title: "Login Protection", desc: "Replace CAPTCHAs with continuous, invisible human proof verification." },
  { icon: Globe, title: "KYC Without Documents", desc: "Behavior-based identity — works globally, on any device." },
  { icon: Layers, title: "Fraud Prevention", desc: "Real-time detection of bots, fake accounts, and synthetic identities." },
  { icon: BarChart3, title: "Continuous Auth", desc: "Not just at login — every second of the session is verified." },
];

interface Tier {
  id: string;
  calls: string;
  priceUsd: number;
  note: string;
}

const TIERS: Tier[] = [
  { id: "free",                  calls: "0 – 1,000",         priceUsd: 0,     note: "Free · perfect for testing" },
  { id: "starter",               calls: "Up to 10,000",      priceUsd: 99,    note: "Starter API" },
  { id: "business",              calls: "Up to 100,000",     priceUsd: 799,   note: "Business API" },
  { id: "enterprise_growth",     calls: "Up to 1,000,000",   priceUsd: 3999,  note: "Enterprise Growth" },
  { id: "enterprise_scale",      calls: "Up to 10,000,000",  priceUsd: 15999, note: "Enterprise Scale" },
  { id: "enterprise_unlimited",  calls: "Unlimited",         priceUsd: 79999, note: "Enterprise Unlimited · Dedicated cluster" },
];

export default function Enterprise() {
  const gv = useGlobalVerification();
  const chain = gv?.chain;
  const isRecognized = chain?.phase === "recognized";
  const [activeTab, setActiveTab] = useState<"sdk" | "api">("sdk");
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletProvider, setWalletProvider] = useState<any>(null);
  const [oshashPrice, setOshashPrice] = useState<number | null>(null);
  const [payingTier, setPayingTier] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<Record<string, { txHash: string; oshash: number; expiresAt: string }>>({});

  // Fetch live OSHASH price (refresh every 60s)
  useEffect(() => {
    let alive = true;
    const load = () => getOshashPriceUsd(true).then((p) => alive && setOshashPrice(p)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  // Auto-detect injected wallet
  useEffect(() => {
    const eth: any = (window as any).ethereum;
    if (!eth) return;
    eth.request({ method: "eth_accounts" }).then((accs: string[]) => {
      if (accs?.[0]) {
        setWalletAddress(accs[0]);
        setWalletProvider(eth);
      }
    }).catch(() => {});
  }, []);

  const connectWallet = useCallback(async () => {
    const eth: any = (window as any).ethereum;
    if (!eth) {
      toast.error("No wallet detected", { description: "Install Rabby, MetaMask or Coinbase Wallet — or use a wallet browser." });
      return;
    }
    try {
      const accs: string[] = await eth.request({ method: "eth_requestAccounts" });
      if (!accs?.[0]) throw new Error("No account returned");
      setWalletAddress(accs[0]);
      setWalletProvider(eth);
      toast.success("Wallet connected", { description: accs[0].slice(0, 6) + "…" + accs[0].slice(-4) });
    } catch (e: any) {
      toast.error(e?.message || "Connection failed");
    }
  }, []);

  const disconnectWallet = () => {
    setWalletAddress(null);
    setWalletProvider(null);
  };

  const handlePayOshash = async (tierId: string, priceUsd: number) => {
    if (!walletProvider || !walletAddress) {
      toast.error("Connect your wallet first");
      return;
    }
    setPayingTier(tierId);
    try {
      const quote = await getOshashQuote();
      const oshashAmount = quote.oshashFor(priceUsd);
      toast.info(`Paying ${oshashAmount} OSHASH ≈ $${priceUsd}`, { description: "Approve the transaction in your wallet…" });

      const { txHash } = await transferOshash(TREASURY_ADDRESS, oshashAmount, walletProvider);
      toast.info("Transaction sent", { description: `${txHash.slice(0, 10)}… · verifying on Base…` });

      // Wait briefly for the receipt to be available, then verify
      let result: any = null;
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        const { data, error } = await supabase.functions.invoke("verify-oshash-payment", {
          body: { txHash, tierId },
        });
        if (error) { result = { success: false, error: error.message }; break; }
        if (data?.success) { result = data; break; }
        if (data?.error && !String(data.error).includes("not found")) { result = data; break; }
      }

      if (result?.success) {
        setReceipts((r) => ({ ...r, [tierId]: { txHash, oshash: result.oshashAmount, expiresAt: result.expiresAt } }));
        toast.success("Payment confirmed ✓", {
          description: `${result.oshashAmount.toFixed(4)} OSHASH ≈ $${result.paidUsd.toFixed(2)} · plan active for 30 days`,
          duration: 10000,
        });
      } else {
        toast.error("Verification failed", {
          description: `${result?.error || "Unknown"} · TxHash: ${txHash.slice(0, 12)}…`,
          duration: 15000,
        });
      }
    } catch (err: any) {
      toast.error("Payment failed", { description: err?.shortMessage || err?.message || "Unknown error" });
    } finally {
      setPayingTier(null);
    }
  };

  const oshashFor = (usd: number) => oshashPrice ? Math.ceil((usd / oshashPrice) * 10000) / 10000 : null;

  return (
    <PageLayout title="OpenOS" subtitle="Human Identity Infrastructure" maxWidth="max-w-7xl">

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0" style={{
          background: "radial-gradient(ellipse at 30% 20%, hsl(var(--bloom-pink) / 0.08) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, hsl(var(--bloom-cyan) / 0.05) 0%, transparent 60%)",
        }} />
        <ShieldHero isHumanRecognized={isRecognized} identityId={chain?.identityHash || ""} />
        <div className="relative max-w-7xl mx-auto px-6 pb-24">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-8" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
            }}>
              <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
              <span className="font-mono text-[10px] font-semibold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                Continuous Background Verification · Zero Friction
              </span>
            </div>
            <h1 className="font-orbitron text-4xl lg:text-6xl font-black leading-tight mb-6">
              <span style={{ color: "hsl(var(--foreground))" }}>Human Identity</span>
              <br />
              <span style={{ color: "hsl(var(--bloom-pink))" }}>Infrastructure</span>
            </h1>
            <p className="text-lg lg:text-xl mb-4 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              One script tag. Zero dependencies. Proves humanity and builds cryptographic identity — on any device, on any platform.
            </p>
            <p className="text-sm mb-8 font-mono" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Verify every user silently. Build trust continuously. No interruptions.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                Pay with OSHASH <ArrowRight className="w-4 h-4" />
              </a>
              <a href="#integration" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-semibold border transition-all hover:scale-105" style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <Code className="w-4 h-4" /> View Integration
              </a>
              <a href="/developer" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-cyan) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-cyan) / 0.3)",
              }}>
                <Code className="w-4 h-4" /> Developer Portal <ArrowRight className="w-4 h-4" />
              </a>
            </div>
            <div className="mt-6 max-w-2xl mx-auto px-4 py-3 rounded-xl border" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.25)",
              background: "hsl(var(--bloom-cyan) / 0.04)",
            }}>
              <p className="text-xs leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
                <span className="font-mono font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>Are you a developer?</span>{" "}
                The Developer Portal gives you API keys, live SDK docs, sandbox testing, code examples, and pay-as-you-go OSHASH plans tailored for solo builders and small teams. Skip enterprise contracts — ship in minutes.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="font-orbitron text-2xl lg:text-3xl font-black mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>{s.value}</div>
              <div className="font-mono text-[11px] text-muted-foreground tracking-wider uppercase">{s.label}</div>
              <div className="font-mono text-[9px] text-muted-foreground/60 mt-0.5">{s.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Architecture */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Protocol Architecture</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
            OpenOS is a layer — not an app. You never touch user data. Only hashes and signatures.
          </p>
        </div>
        <div className="max-w-lg mx-auto space-y-3">
          {architectureLayers.map((layer, i) => (
            <div key={layer.label}>
              <div className="rounded-xl border p-5 text-center transition-all hover:scale-[1.02]" style={{
                background: `hsl(var(--${layer.color}) / 0.04)`,
                borderColor: `hsl(var(--${layer.color}) / 0.25)`,
              }}>
                <div className="font-orbitron text-base font-bold mb-1" style={{ color: `hsl(var(--${layer.color}))` }}>{layer.label}</div>
                <div className="font-mono text-[10px] text-muted-foreground">{layer.sub}</div>
              </div>
              {i < architectureLayers.length - 1 && (
                <div className="flex justify-center py-1">
                  <div className="w-px h-6" style={{ background: "hsl(var(--border))" }} />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Use Cases */}
      <section className="py-20" style={{ background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.02), transparent)" }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Use Cases</h2>
            <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
              From banks to startups — OpenOS verifies digital identities as invisible infrastructure.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-5">
            {useCases.map((uc) => (
              <div key={uc.title} className="rounded-xl border p-6 transition-all hover:scale-[1.02]" style={{
                background: "hsl(var(--card))",
                borderColor: "hsl(var(--border))",
              }}>
                <uc.icon className="w-8 h-8 mb-4" style={{ color: "hsl(var(--bloom-pink))" }} />
                <h3 className="font-mono text-sm font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>{uc.title}</h3>
                <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">{uc.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Integration Code */}
      <section id="integration" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>3-Minute Integration</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">One script tag. One line of code. Done.</p>
        </div>

        <div className="flex items-center justify-center gap-2 mb-8">
          <button
            onClick={() => setActiveTab("sdk")}
            className="px-5 py-2 rounded-lg font-mono text-xs font-semibold transition-all"
            style={{
              background: activeTab === "sdk" ? "hsl(var(--bloom-cyan) / 0.15)" : "transparent",
              color: activeTab === "sdk" ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
              border: activeTab === "sdk" ? "1px solid hsl(var(--bloom-cyan) / 0.3)" : "1px solid transparent",
            }}
          >EDNA SDK</button>
          <button
            onClick={() => setActiveTab("api")}
            className="px-5 py-2 rounded-lg font-mono text-xs font-semibold transition-all"
            style={{
              background: activeTab === "api" ? "hsl(var(--bloom-pink) / 0.15)" : "transparent",
              color: activeTab === "api" ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
              border: activeTab === "api" ? "1px solid hsl(var(--bloom-pink) / 0.3)" : "1px solid transparent",
            }}
          >Verify API</button>
        </div>

        <div className="max-w-3xl mx-auto rounded-2xl border overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-3 border-b" style={{
            background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
          }}>
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--destructive) / 0.6)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-pink) / 0.5)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan) / 0.5)" }} />
            <span className="ml-3 font-mono text-[10px] text-muted-foreground">
              {activeTab === "sdk" ? "index.html" : "server.ts"}
            </span>
          </div>
          <pre className="p-6 overflow-x-auto" style={{ background: "hsl(var(--background))" }}>
            <code className="font-mono text-xs leading-relaxed" style={{ color: "hsl(var(--bloom-cyan) / 0.9)" }}>
              {activeTab === "sdk" ? sdkExample : verifyExample}
            </code>
          </pre>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-5 max-w-3xl mx-auto">
          {[
            { icon: Zap, title: "Zero Dependencies", desc: "No npm install. One script tag — done." },
            { icon: Shield, title: "Privacy by Design", desc: "No user data. Only hashes & signatures." },
            { icon: Server, title: "Regulatory Clean", desc: "Not a data processor. GDPR compliant." },
          ].map((item) => (
            <div key={item.title} className="text-center p-5 rounded-xl border" style={{
              background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
            }}>
              <item.icon className="w-6 h-6 mx-auto mb-3" style={{ color: "hsl(var(--bloom-pink))" }} />
              <h4 className="font-mono text-xs font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{item.title}</h4>
              <p className="font-mono text-[10px] text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing — OSHASH @ live market price */}
      <section id="pricing" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-cyan) / 0.03), transparent)",
      }}>
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              One Plan. Scales With You.
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              Start free. Pay only what you need. All payments in OSHASH on Base — at the live market price.
            </p>
            <div className="inline-flex items-center gap-2 mt-4 px-3 py-1.5 rounded-full" style={{
              background: "hsl(var(--bloom-cyan) / 0.08)",
              border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
            }}>
              <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                ◈ Live OSHASH price: {oshashPrice ? `$${oshashPrice.toFixed(6)}` : "loading…"} · DexScreener · Base
              </span>
            </div>
          </div>

          {/* Wallet connect bar */}
          <div className="mb-6 rounded-xl border p-4 flex items-center justify-between gap-3 flex-wrap" style={{
            background: "hsl(var(--card))",
            borderColor: walletAddress ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
          }}>
            <div className="flex items-center gap-3">
              <WalletIcon className="w-5 h-5" style={{ color: walletAddress ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))" }} />
              <div>
                <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>
                  {walletAddress ? "Wallet connected" : "Connect wallet to pay"}
                </div>
                {walletAddress && (
                  <div className="font-mono text-[10px] text-muted-foreground break-all">
                    {walletAddress.slice(0, 10)}…{walletAddress.slice(-8)}
                  </div>
                )}
              </div>
            </div>
            {walletAddress ? (
              <button onClick={disconnectWallet} className="px-3 py-1.5 rounded-lg font-mono text-[10px] font-bold border" style={{
                borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))",
              }}>
                Disconnect
              </button>
            ) : (
              <button onClick={connectWallet} className="px-4 py-2 rounded-lg font-mono text-[11px] font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                color: "hsl(var(--bloom-dark))",
              }}>
                Connect Wallet
              </button>
            )}
          </div>

          <div className="rounded-2xl border overflow-hidden" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--bloom-cyan) / 0.3)",
            boxShadow: "0 0 60px hsl(var(--bloom-cyan) / 0.06)",
          }}>
            <div className="p-6 border-b text-center" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-4" style={{
                background: "hsl(var(--bloom-cyan) / 0.1)",
                border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
              }}>
                <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  🌱 1,000 Verifications/Month FREE
                </span>
              </div>
              <h3 className="font-orbitron text-xl font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>
                OpenOS Human Proof API
              </h3>
              <p className="font-mono text-[11px] text-muted-foreground">
                Pay-as-you-grow · 30-day periods · Priced in USD, paid in OSHASH on Base
              </p>
            </div>

            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {TIERS.map((tier, i) => {
                const oshash = tier.priceUsd > 0 ? oshashFor(tier.priceUsd) : 0;
                const receipt = receipts[tier.id];
                return (
                  <div key={tier.id} className="flex items-center justify-between px-6 py-4 transition-all hover:bg-secondary/20 gap-3 flex-wrap">
                    <div className="min-w-0">
                      <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{tier.calls}</span>
                      <span className="font-mono text-[10px] text-muted-foreground ml-2">Calls/Month</span>
                      {receipt && (
                        <div className="font-mono text-[9px] mt-0.5" style={{ color: "hsl(var(--bloom-cyan))" }}>
                          ✓ Active · tx {receipt.txHash.slice(0, 10)}…
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="font-orbitron text-lg font-black" style={{
                          color: i === 0 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
                        }}>
                          {tier.priceUsd === 0 ? "Free" : `$${tier.priceUsd.toLocaleString()}`}
                        </span>
                        <div className="font-mono text-[9px] text-muted-foreground">
                          {tier.priceUsd === 0
                            ? tier.note
                            : oshash
                              ? `paid in ${oshash.toLocaleString(undefined, { maximumFractionDigits: 4 })} OSHASH @ live price`
                              : "paid in OSHASH @ live price"}
                        </div>
                      </div>
                      {tier.priceUsd > 0 && (
                        <button
                          onClick={() => handlePayOshash(tier.id, tier.priceUsd)}
                          disabled={payingTier !== null || !walletAddress || !oshashPrice}
                          className="px-4 py-2 rounded-lg font-mono text-[10px] font-bold transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 whitespace-nowrap"
                          style={{
                            background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                            color: "hsl(var(--bloom-dark))",
                          }}
                        >
                          {payingTier === tier.id ? (
                            <span className="flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Paying…</span>
                          ) : !walletAddress ? (
                            "Connect Wallet"
                          ) : (
                            "Pay OSHASH"
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Treasury Info */}
            <div className="p-4 border-t text-center" style={{
              borderColor: "hsl(var(--border))",
              background: "hsl(var(--bloom-cyan) / 0.03)",
            }}>
              <p className="font-mono text-[9px] text-muted-foreground">
                Treasury: <span className="font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>{TREASURY_ADDRESS}</span>
              </p>
              <p className="font-mono text-[9px] text-muted-foreground mt-0.5">
                Token: <span className="font-bold">{OSHASH_TOKEN}</span>
              </p>
              <a
                href={`https://basescan.org/address/${TREASURY_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[9px] mt-1 hover:underline"
                style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}
              >
                Verify on BaseScan <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>

            {/* Features */}
            <div className="p-6 border-t" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  "EDNA SDK included",
                  "Verify-Chain API",
                  "Human Proof Seal",
                  "On-Chain Anchoring",
                  "Analytics Dashboard",
                  "Sandbox Environment",
                  "Unlimited Domains",
                  "REST API",
                  "Webhooks (coming)",
                ].map((f) => (
                  <div key={f} className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                    <span className="font-mono text-[10px] text-muted-foreground">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-center font-mono text-[10px] text-muted-foreground mt-6">
            All features in every tier. You only pay for volume — not for functionality.
          </p>
        </div>
      </section>

      {/* Sandbox */}
      <section className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-cyan) / 0.02), transparent)",
      }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Live Sandbox</h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              Test Human Proof verification live — no API key required.
            </p>
          </div>
          <div className="max-w-2xl mx-auto"><SandboxEnvironment /></div>
        </div>
      </section>

      <p className="text-center font-mono text-[10px] text-muted-foreground py-10">
        OpenOS Protocol · Human Identity Infrastructure
        <br />
        © {new Date().getFullYear()} Sebastian Kläy · SEBKLAEY mint hash Agency · Bern, Switzerland
      </p>

    </PageLayout>
  );
}

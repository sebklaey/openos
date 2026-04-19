/**
 * Developer Documentation — OpenOS EDNA Infrastructure
 * Integration guide for third-party developers.
 */
import { useState, useEffect, useCallback } from "react";
import { Copy, Check, ExternalLink, Shield, Zap, Globe, CreditCard, LayoutDashboard, Wallet as WalletIcon, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { supabase } from "@/integrations/supabase/client";
import DeveloperAuth from "@/components/DeveloperAuth";
import { TREASURY_ADDRESS } from "@/lib/usdc-payments";
import { transferOshash, OSHASH_TOKEN } from "@/lib/oshash-transfer";
import { getOshashQuote, getOshashPriceUsd } from "@/lib/oshash-pricing";
import { toast } from "sonner";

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


const CODE_SCRIPT_TAG = `<!-- Add to your HTML -->
<script src="https://openos.space/edna-sdk.js"><\/script>
<script>
  const edna = new EdnaSDK({ apiKey: 'YOUR_API_KEY' });
  edna.observe(document);

  // Called when user is verified as human
  edna.onHuman(function(proof) {
    console.log('Human verified:', proof.confidence);
  });

  // Called when bot detected
  edna.onBot(function(proof) {
    console.log('Bot detected:', proof.classification);
  });
<\/script>`;

const CODE_VERIFY = `// Verify identity level via API
const proof = edna.getProof();
const result = await edna.verify();

console.log(result);
// {
//   valid: true,
//   level: "B",
//   isHuman: true,
//   confidence: 0.952,
//   chainLength: 47,
//   chainIntact: true,
//   protocol: "OpenOS EDNA v1.0"
// }`;

const CODE_SEAL = `// Show the Human Proof badge on your page
edna.showSeal('#human-proof-badge', { size: 48 });

// HTML: <div id="human-proof-badge"></div>`;

const CODE_API_DIRECT = `// Direct API call (server-side)
const response = await fetch(
  'https://openos.lovable.app/functions/v1/verify-chain',
  {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': 'YOUR_API_KEY'
    },
    body: JSON.stringify({
      chainHash: '0xabc...',
      identityHash: '0xdef...',
      chainLength: 150,
      confidence: 0.98,
      classification: 'human',
      chainValid: true
    })
  }
);

const result = await response.json();
// { valid: true, level: "A", isHuman: true, ... }`;

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      className="absolute top-2 right-2 p-1.5 rounded bg-muted/50 hover:bg-muted transition-colors"
    >
      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-muted-foreground" />}
    </button>
  );
}

function CodeBlock({ code, lang = "html" }: { code: string; lang?: string }) {
  return (
    <div className="relative rounded-lg bg-[#0a0a0f] border border-border/30 overflow-hidden">
      <CopyButton text={code} />
      <pre className="p-4 pr-12 overflow-x-auto text-sm font-mono text-muted-foreground leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export default function Docs() {
  const [activeTab, setActiveTab] = useState<"quickstart" | "api" | "pricing">("quickstart");
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const isRecognized = gv?.isRecognized;
  const [user, setUser] = useState<any>(null);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletProvider, setWalletProvider] = useState<any>(null);
  const [oshashPrice, setOshashPrice] = useState<number | null>(null);
  const [payingTier, setPayingTier] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<Record<string, { txHash: string; oshash: number; expiresAt: string }>>({});

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => setUser(user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Live OSHASH price (refresh every 60s)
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
    <PageLayout title="Developer Docs" subtitle="OpenOS EDNA Infrastructure Integration Guide">
      <div className="max-w-4xl mx-auto px-4 py-12 space-y-8">
        {/* Header */}
        <div className="space-y-3 flex items-start justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">OpenOS Developer Docs</h1>
            <p className="text-muted-foreground text-lg">
              Human Identity Infrastructure — one script tag, zero dependencies.
            </p>
          </div>
          {user ? (
            <button
              onClick={() => navigate("/dashboard")}
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-primary/40 bg-primary/10 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              Dashboard
            </button>
          ) : null}
        </div>

        {/* Auth — show when not logged in */}
        {!user && (
          <DeveloperAuth />
        )}

        {/* Tabs */}
        <div className="flex gap-1 bg-muted/30 rounded-lg p-1 w-fit">
          {(["quickstart", "api", "pricing"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                activeTab === tab ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "quickstart" ? "Quick Start" : tab === "api" ? "API Reference" : "Pricing"}
            </button>
          ))}
        </div>

        {/* Quick Start */}
        {activeTab === "quickstart" && (
          <div className="space-y-8">
            {/* Value Props */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-border/30 bg-card/50 space-y-2">
                <Shield className="w-6 h-6 text-primary" />
                <h3 className="font-semibold">Human Proof</h3>
                <p className="text-sm text-muted-foreground">Continuous real-time bot detection. No CAPTCHAs, no friction.</p>
              </div>
              <div className="p-4 rounded-xl border border-border/30 bg-card/50 space-y-2">
                <Zap className="w-6 h-6 text-primary" />
                <h3 className="font-semibold">Identity Chain</h3>
                <p className="text-sm text-muted-foreground">Proof-of-Continuous-Presence. Every interaction signed and chained.</p>
              </div>
              <div className="p-4 rounded-xl border border-border/30 bg-card/50 space-y-2">
                <Globe className="w-6 h-6 text-primary" />
                <h3 className="font-semibold">Privacy First</h3>
                <p className="text-sm text-muted-foreground">No data leaves the device. Only hashes and signatures are verified.</p>
              </div>
            </div>

            {/* Step 1 */}
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">1. Add the SDK</h2>
              <p className="text-muted-foreground">One script tag. Works on any website.</p>
              <CodeBlock code={CODE_SCRIPT_TAG} />
            </div>

            {/* Step 2 */}
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">2. Verify Identity Level</h2>
              <p className="text-muted-foreground">Call the API to check chain integrity and identity level.</p>
              <CodeBlock code={CODE_VERIFY} lang="javascript" />
            </div>

            {/* Step 3 */}
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">3. Show the Seal (Optional)</h2>
              <p className="text-muted-foreground">Display a real-time Human Proof badge on your site.</p>
              <CodeBlock code={CODE_SEAL} lang="javascript" />
            </div>

            {/* Identity Levels */}
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">Identity Levels</h2>
              <div className="rounded-xl border border-border/30 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="text-left p-3 font-medium">Level</th>
                      <th className="text-left p-3 font-medium">Confidence</th>
                      <th className="text-left p-3 font-medium">Chain</th>
                      <th className="text-left p-3 font-medium">Use Case</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    <tr><td className="p-3 font-mono text-primary">A+</td><td className="p-3">≥99%</td><td className="p-3">100+ blocks, intact</td><td className="p-3 text-muted-foreground">Banking, Government ID</td></tr>
                    <tr><td className="p-3 font-mono text-primary">A</td><td className="p-3">≥95%</td><td className="p-3">50+ blocks, intact</td><td className="p-3 text-muted-foreground">Financial services, SSO</td></tr>
                    <tr><td className="p-3 font-mono text-primary">B</td><td className="p-3">≥90%</td><td className="p-3">20+ blocks, intact</td><td className="p-3 text-muted-foreground">Social media, E-commerce</td></tr>
                    <tr><td className="p-3 font-mono text-primary">C</td><td className="p-3">≥80%</td><td className="p-3">5+ blocks</td><td className="p-3 text-muted-foreground">Comment sections, Forms</td></tr>
                    <tr><td className="p-3 font-mono text-muted-foreground">pending</td><td className="p-3">≥50%</td><td className="p-3">any</td><td className="p-3 text-muted-foreground">Gathering data</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* API Reference */}
        {activeTab === "api" && (
          <div className="space-y-8">
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">POST /verify-chain</h2>
              <p className="text-muted-foreground">
                Public verification endpoint. Validates chain integrity and returns identity level.
                No behavioral data is transmitted — only hashes and chain metadata.
              </p>
              <CodeBlock code={CODE_API_DIRECT} lang="javascript" />
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-semibold">Request Body</h2>
              <div className="rounded-xl border border-border/30 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="text-left p-3 font-medium">Field</th>
                      <th className="text-left p-3 font-medium">Type</th>
                      <th className="text-left p-3 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    <tr><td className="p-3 font-mono">chainHash</td><td className="p-3">string</td><td className="p-3 text-muted-foreground">Last block hash of the presence chain</td></tr>
                    <tr><td className="p-3 font-mono">identityHash</td><td className="p-3">string</td><td className="p-3 text-muted-foreground">SHA-256 hash of behavioral proof</td></tr>
                    <tr><td className="p-3 font-mono">chainLength</td><td className="p-3">number</td><td className="p-3 text-muted-foreground">Total blocks in the chain</td></tr>
                    <tr><td className="p-3 font-mono">confidence</td><td className="p-3">number</td><td className="p-3 text-muted-foreground">Human confidence score (0–1)</td></tr>
                    <tr><td className="p-3 font-mono">classification</td><td className="p-3">string</td><td className="p-3 text-muted-foreground">human | likely_human | uncertain | likely_bot | bot</td></tr>
                    <tr><td className="p-3 font-mono">chainValid</td><td className="p-3">boolean</td><td className="p-3 text-muted-foreground">Whether the chain integrity is intact</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-semibold">Response</h2>
              <div className="rounded-xl border border-border/30 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30">
                    <tr>
                      <th className="text-left p-3 font-medium">Field</th>
                      <th className="text-left p-3 font-medium">Type</th>
                      <th className="text-left p-3 font-medium">Description</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/20">
                    <tr><td className="p-3 font-mono">valid</td><td className="p-3">boolean</td><td className="p-3 text-muted-foreground">Chain valid AND human verified</td></tr>
                    <tr><td className="p-3 font-mono">level</td><td className="p-3">string</td><td className="p-3 text-muted-foreground">Identity level: A+ | A | B | C | pending | none</td></tr>
                    <tr><td className="p-3 font-mono">isHuman</td><td className="p-3">boolean</td><td className="p-3 text-muted-foreground">Whether the user is classified as human</td></tr>
                    <tr><td className="p-3 font-mono">confidence</td><td className="p-3">number</td><td className="p-3 text-muted-foreground">Verified confidence score</td></tr>
                    <tr><td className="p-3 font-mono">chainLength</td><td className="p-3">number</td><td className="p-3 text-muted-foreground">Number of blocks in the chain</td></tr>
                    <tr><td className="p-3 font-mono">protocol</td><td className="p-3">string</td><td className="p-3 text-muted-foreground">Protocol version identifier</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Pricing */}
        {activeTab === "pricing" && (
          <div className="space-y-8">
            <div className="space-y-3 text-center">
              <h2 className="text-2xl font-bold">One Plan. Scales With You.</h2>
              <p className="text-muted-foreground text-lg">
                Start free. Pay only what you need. No tiers, no tricks.
              </p>
              <p className="text-sm text-primary font-medium">🌱 1,000 Verifications/Month FREE</p>
            </div>

            <div className="text-center space-y-1">
              <p className="text-sm font-medium text-muted-foreground">OpenOS Human Proof API</p>
              <p className="text-xs text-muted-foreground">Pay-as-you-grow · No minimum term · Cancel anytime</p>
            </div>

            {/* Volume tiers */}
            <div className="space-y-3">
              {[
                { range: "0 – 1,000", unit: "Calls/Month", price: "Free", label: "Perfect for testing & getting started" },
                { range: "Up to 10,000", unit: "Calls/Month", price: "$99/mo", label: "Starter API" },
                { range: "Up to 100,000", unit: "Calls/Month", price: "$799/mo", label: "Business API" },
                { range: "Up to 1,000,000", unit: "Calls/Month", price: "$3,999/mo", label: "Enterprise Growth" },
                { range: "Up to 10,000,000", unit: "Calls/Month", price: "$15,999/mo", label: "Enterprise Scale" },
                { range: "Unlimited", unit: "Calls/Month", price: "$79,999/mo", label: "Enterprise Unlimited · Dedicated cluster" },
              ].map((tier, i) => (
                <div key={i} className={`flex items-center justify-between p-4 rounded-xl border ${i === 0 ? "border-primary/40 bg-primary/5" : "border-border/30 bg-card/50"}`}>
                  <div>
                    <p className="font-semibold">{tier.range} <span className="text-xs text-muted-foreground font-normal">{tier.unit}</span></p>
                    <p className="text-sm text-muted-foreground">{tier.label}</p>
                  </div>
                  <p className={`text-lg font-bold ${i === 0 ? "text-primary" : ""}`}>{tier.price}</p>
                </div>
              ))}
            </div>

            {/* Features included */}
            <div className="rounded-xl border border-border/30 bg-card/50 p-6 space-y-4">
              <h3 className="font-semibold text-center">All features included in every tier</h3>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-sm">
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
                    <Check className="w-4 h-4 text-green-400 shrink-0" />
                    <span className="text-muted-foreground">{f}</span>
                  </div>
                ))}
              </div>
              <p className="text-center text-xs text-muted-foreground pt-2">
                You only pay for volume — not for functionality.
              </p>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}

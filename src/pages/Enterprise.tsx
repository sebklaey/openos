import { useState, useEffect } from "react";
import web4Logo from "@/assets/web4-logo.png";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { useNavigate } from "react-router-dom";
import { Check, Shield, Zap, Globe, Lock, BarChart3, Code, Key, Copy, Clock, CreditCard, Link2, Fingerprint, Sparkles } from "lucide-react";
import HamburgerMenu from "@/components/HamburgerMenu";
import AppFooter from "@/components/AppFooter";
import ShieldHero from "@/components/ShieldHero";
import AnalyticsDashboard from "@/components/AnalyticsDashboard";
import SandboxEnvironment from "@/components/SandboxEnvironment";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";

const codeExample = `// OpenOS Identity Verification API
const response = await fetch(
  "https://api.openos.id/v1/verify",
  {
    method: "POST",
    headers: {
      "Authorization": "Bearer YOUR_API_KEY",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      session_id: "sess_abc123",
      rounds: 7,
      threshold: 5,
      match_confidence: 1.0
    })
  }
);

const result = await response.json();
// {
//   verified: true,
//   matches: 6,
//   rounds_total: 7,
//   confidence: 1.0,
//   human_proof_hash: "0x7a4d...",
//   billing_proof: {
//     call_hash: "0x3f9a...",
//     sha512_hash: "a8b2c1...",
//     chain_index: 4821,
//     timestamp: 1712534400,
//     verifiable: true
//   }
// }`;

const stats = [
  { value: "LIVE", label: "Continuous Proof", sub: "Not one-time — every second" },
  { value: "0 Gas", label: "On-Chain Signed", sub: "Every 3s · Base L2" },
  { value: "E-DNA", label: "Behavioral Biometrics", sub: "Multi-signal bot detection" },
  { value: "FREE", label: "Forever", sub: "No bots. No cost." },
];

const useCases = [
  { icon: Shield, title: "KYC / AML Compliance", desc: "Behavioral biometric verification for regulated industries. Replaces expensive manual reviews." },
  { icon: Lock, title: "Fraud Prevention", desc: "Real-time detection of bots, fake accounts, and synthetic identities." },
  { icon: Globe, title: "Global Onboarding", desc: "Identity verification without documents — works in any country, on any device." },
  { icon: BarChart3, title: "Continuous Authentication", desc: "Ongoing session verification instead of one-time login checks." },
];

const humanProofFeatures = [
  "7-Round Human Proof Verification",
  "REST API — Unlimited Calls · Free Forever",
  "Bot / Human Detection — Continuous",
  "On-Chain Proof Anchoring (Base L2)",
  "Passive E-DNA Collection (local, hashed)",
  "Builds Toward Genesis Identity (3s signed)",
  "Basic Analytics Dashboard",
  "Sandbox Environment",
];

const identityBetaFeatures = [
  "24-Round Identity Verification",
  "E-DNA Behavioral Biometrics",
  "Cross-Device Identity Pairing",
  "Genesis Protocol (C/B/A Certificates)",
  "REST Endpoints",
  "Not available in Beta — requires Genesis identities",
  "On-Chain Proof Anchoring (Base L2)",
  "Post-Beta: Premium pricing · Above market rate",
  "Continuous A+ Verification: Highest tier pricing",
];

interface PlanCard {
  id: string;
  name: string;
  monthlyPriceId: string;
  annualPriceId: string | null;
  priceMonthly: string;
  priceAnnual: string | null;
  verifications: string;
  features: string[];
  highlight?: boolean;
}

const paidPlans: PlanCard[] = [
  {
    id: "starter_api",
    name: "Starter",
    monthlyPriceId: "starter_monthly",
    annualPriceId: "starter_annual",
    priceMonthly: "$99",
    priceAnnual: "$79",
    verifications: "10,000/mo",
    features: ["REST & WebSocket API", "Sandbox Environment", "Community Support", "Basic Analytics"],
  },
  {
    id: "business_api",
    name: "Business",
    monthlyPriceId: "business_monthly",
    annualPriceId: "business_annual",
    priceMonthly: "$799",
    priceAnnual: "$639",
    verifications: "100,000/mo",
    features: ["Everything in Starter", "Behavioral Analytics", "Priority Support", "White-Label"],
    highlight: true,
  },
  {
    id: "enterprise_growth",
    name: "Growth",
    monthlyPriceId: "enterprise_growth_monthly",
    annualPriceId: "enterprise_growth_annual",
    priceMonthly: "$3,999",
    priceAnnual: "$3,199",
    verifications: "1M/mo",
    features: ["Everything in Business", "Dedicated Infrastructure", "Custom SLA", "Priority Support"],
  },
  {
    id: "enterprise_scale",
    name: "Scale",
    monthlyPriceId: "enterprise_scale_monthly",
    annualPriceId: null,
    priceMonthly: "$15,999",
    priceAnnual: null,
    verifications: "10M/mo",
    features: ["Everything in Growth", "Multi-Region", "On-Premise Option", "24/7 Support", "SOC 2"],
  },
  {
    id: "enterprise_unlimited",
    name: "Unlimited",
    monthlyPriceId: "enterprise_unlimited_monthly",
    annualPriceId: null,
    priceMonthly: "$79,999",
    priceAnnual: null,
    verifications: "Unlimited",
    features: ["Everything in Scale", "Dedicated Cluster", "On-Premise Deploy", "Custom API Limits", "99.99% SLA"],
  },
];

export default function Enterprise() {
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const chain = gv?.chain;
  const isRecognized = chain?.phase === "recognized";
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [user, setUser] = useState<any>(null);
  const { openCheckout, loading: checkoutLoading } = usePaddleCheckout();
  const { isActive, tier, tierLabel } = useSubscription();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  }, []);

  const handleGenerateKey = () => {
    setGenerating(true);
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let key = "openos_beta_";
    for (let i = 0; i < 32; i++) key += chars[Math.floor(Math.random() * chars.length)];
    setTimeout(() => { setApiKey(key); setGenerating(false); }, 1500);
  };

  const handleCopy = () => {
    if (apiKey) {
      navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubscribe = (plan: PlanCard) => {
    if (!user) {
      navigate("/auth");
      return;
    }
    const priceId = billingCycle === "annual" && plan.annualPriceId
      ? plan.annualPriceId
      : plan.monthlyPriceId;
    openCheckout({
      priceId,
      quantity: 1,
      customerEmail: user.email,
      customData: { userId: user.id },
      successUrl: `${window.location.origin}/dashboard?checkout=success`,
    });
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <PaymentTestModeBanner />

      {/* Nav */}
      <nav className="border-b sticky top-0 z-50 backdrop-blur-xl" style={{
        borderColor: "hsl(var(--border))",
        background: "hsl(var(--background) / 0.85)",
      }}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={web4Logo} alt="Web4 Logo" width={48} height={48} className="shrink-0" />
            <span className="font-orbitron text-sm font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
              OPEN<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
            </span>
          </div>
          <HamburgerMenu />
        </div>
      </nav>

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
                Two APIs — Human Proof Free Forever
              </span>
            </div>
            <h1 className="font-orbitron text-4xl lg:text-6xl font-black leading-tight mb-6">
              <span style={{ color: "hsl(var(--foreground))" }}>OpenAPI</span>
              <br />
              <span style={{ color: "hsl(var(--bloom-pink))" }}>Two-Tier Model</span>
            </h1>
            <p className="text-lg lg:text-xl mb-4 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              The world's first behavioral identity protocol.
              Human Proof is free — forever. Human Identity API launches after Beta.
            </p>
            <p className="text-sm mb-8 font-mono" style={{ color: "hsl(var(--bloom-cyan))" }}>
              «Is it a human?» → Human Proof API — free forever, continuous real-time verification. «Which human is it?» → Human Identity API — post-Beta, premium pricing. Requires completed Genesis.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                View Plans <CreditCard className="w-4 h-4" />
              </a>
              <a href="#api" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-semibold border transition-all hover:scale-105" style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <Code className="w-4 h-4" /> View API Example
              </a>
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

      {/* Use Cases */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Use Cases</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
            From financial institutions to global platforms — OpenOS verifies digital identities at any scale.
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
      </section>

      {/* Free Tier Cards */}
      <section id="api-key" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.03), transparent)",
      }}>
        <div className="max-w-5xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Get Your Beta API Key
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              Free during Beta. No credit card required. Start building now.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {/* Tier 1: Human Proof */}
            <div className="rounded-2xl border p-6" style={{
              background: "hsl(var(--card))",
              borderColor: "hsl(var(--bloom-cyan) / 0.4)",
              boxShadow: "0 0 40px hsl(var(--bloom-cyan) / 0.08)",
            }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="px-2.5 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-widest uppercase" style={{
                  background: "hsl(var(--bloom-cyan))", color: "hsl(var(--bloom-dark))",
                }}>Free Forever</div>
              </div>
              <h3 className="font-orbitron text-lg font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>Human Proof Verification</h3>
              <p className="font-mono text-[11px] text-muted-foreground mb-1">Standard OpenOS Protocol</p>
              <p className="font-mono text-[10px] mb-4" style={{ color: "hsl(var(--bloom-cyan))" }}>
                «Is it a human?» — Free forever. Continuous real-time verification + passive identity data collection.
              </p>
              <ul className="space-y-2 mb-6">
                {humanProofFeatures.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                    <span className="font-mono text-[11px] text-muted-foreground leading-relaxed">{f}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline gap-2 mb-4">
                <span className="font-orbitron text-3xl font-black" style={{ color: "hsl(var(--bloom-cyan))" }}>$0</span>
                <span className="font-mono text-sm text-muted-foreground">/forever</span>
              </div>
              <div className="rounded-lg p-2 text-center" style={{
                background: "hsl(var(--bloom-cyan) / 0.08)",
                border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
              }}>
                <p className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  Unlimited API calls · Free forever · Passive identity building
                </p>
              </div>
            </div>

            {/* Tier 2: Identity — Beta */}
            <div className="rounded-2xl border p-6" style={{
              background: "hsl(var(--card))",
              borderColor: "hsl(var(--bloom-pink) / 0.3)",
              boxShadow: "0 0 40px hsl(var(--bloom-pink) / 0.08)",
            }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="px-2.5 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-widest uppercase" style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.7))",
                  color: "hsl(var(--bloom-dark))",
                }}>Not Available in Beta</div>
                <span className="font-mono text-[10px] text-muted-foreground">Requires Genesis</span>
              </div>
              <h3 className="font-orbitron text-lg font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>Identity Verification</h3>
              <p className="font-mono text-[11px] text-muted-foreground mb-1">E-DNA Behavioral Biometrics</p>
              <p className="font-mono text-[10px] mb-4" style={{ color: "hsl(var(--bloom-pink))" }}>
                «Which human is it?» — A+ Gold Standard. Available when Genesis identities exist. Premium pricing.
              </p>
              <ul className="space-y-2 mb-6">
                {identityBetaFeatures.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-pink))" }} />
                    <span className="font-mono text-[11px] text-muted-foreground leading-relaxed">{f}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-baseline gap-2 mb-4">
                <span className="font-orbitron text-3xl font-black" style={{ color: "hsl(var(--bloom-pink))" }}>—</span>
                <span className="font-mono text-sm text-muted-foreground">Coming soon</span>
              </div>
              <div className="rounded-lg p-2 text-center" style={{
                background: "hsl(var(--bloom-pink) / 0.05)",
                border: "1px solid hsl(var(--bloom-pink) / 0.15)",
              }}>
                <p className="font-mono text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Premium API · A+ Gold Standard · Continuous verification · Above market rate
                </p>
              </div>
            </div>
          </div>

          {/* Silent Genesis — Selling Point */}
          <div className="mt-8 rounded-2xl border p-6 relative overflow-hidden" style={{
            background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.04), hsl(var(--bloom-pink) / 0.04))",
            borderColor: "hsl(var(--bloom-cyan) / 0.25)",
          }}>
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-10" style={{
              background: "radial-gradient(circle, hsl(var(--bloom-pink)), transparent 70%)",
              transform: "translate(30%, -30%)",
            }} />
            <div className="relative">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2 rounded-lg" style={{ background: "hsl(var(--bloom-cyan) / 0.1)" }}>
                  <Link2 className="w-5 h-5" style={{ color: "hsl(var(--bloom-cyan))" }} />
                </div>
                <div>
                  <h3 className="font-orbitron text-base font-bold" style={{ color: "hsl(var(--foreground))" }}>
                    Silent Genesis — Identity Built-In
                  </h3>
                  <p className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    Every Human Proof call auto-builds a cryptographic identity
                  </p>
                </div>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground leading-relaxed mb-5">
                Every API call to Human Proof doesn't just verify — it silently creates a <strong style={{ color: "hsl(var(--foreground))" }}>Genesis Moment</strong> for new users and grows their <strong style={{ color: "hsl(var(--foreground))" }}>EDNA Signature Chain</strong> with every subsequent call. When the Human Identity API launches post-beta, your users already have a fully formed identity — zero cold start, instant activation.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl p-4 text-center" style={{
                  background: "hsl(var(--bloom-dark) / 0.5)",
                  border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
                }}>
                  <Fingerprint className="w-6 h-6 mx-auto mb-2" style={{ color: "hsl(var(--bloom-cyan))" }} />
                  <div className="font-orbitron text-sm font-bold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>Auto Genesis</div>
                  <p className="font-mono text-[9px] text-muted-foreground">
                    First API call creates EIP-712 signed genesis moment — 0 gas, server-side
                  </p>
                </div>
                <div className="rounded-xl p-4 text-center" style={{
                  background: "hsl(var(--bloom-dark) / 0.5)",
                  border: "1px solid hsl(var(--bloom-pink) / 0.15)",
                }}>
                  <Sparkles className="w-6 h-6 mx-auto mb-2" style={{ color: "hsl(var(--bloom-pink))" }} />
                  <div className="font-orbitron text-sm font-bold mb-1" style={{ color: "hsl(var(--bloom-pink))" }}>Chain Growth</div>
                  <p className="font-mono text-[9px] text-muted-foreground">
                    Every call adds a signed Chladni flower — signature chain grows continuously
                  </p>
                </div>
                <div className="rounded-xl p-4 text-center" style={{
                  background: "hsl(var(--bloom-dark) / 0.5)",
                  border: "1px solid hsl(var(--foreground) / 0.1)",
                }}>
                  <Zap className="w-6 h-6 mx-auto mb-2" style={{ color: "hsl(var(--foreground) / 0.8)" }} />
                  <div className="font-orbitron text-sm font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>Zero Cold Start</div>
                  <p className="font-mono text-[9px] text-muted-foreground">
                    When Identity API launches, every user is pre-verified — instant upgrade path
                  </p>
                </div>
              </div>
              <div className="mt-4 rounded-lg p-2.5 text-center" style={{
                background: "hsl(var(--bloom-cyan) / 0.06)",
                border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
              }}>
                <p className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  🌱 Use Human Proof today → Your users get Human Identity for free when it launches
                </p>
              </div>
            </div>
          </div>

          {/* API Key Generation */}
          <div className="mt-8 rounded-2xl border p-6" style={{
            background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
          }}>
            <h3 className="font-orbitron text-base font-bold mb-4 text-center" style={{ color: "hsl(var(--foreground))" }}>
              Get Your Beta API Key
            </h3>
            {!apiKey ? (
              <button
                onClick={handleGenerateKey}
                disabled={generating}
                className="w-full py-3.5 rounded-xl font-mono text-sm font-bold tracking-wider transition-all hover:scale-[1.02] disabled:opacity-60"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  color: "hsl(var(--bloom-dark))",
                  boxShadow: "0 0 25px hsl(var(--bloom-pink) / 0.25)",
                }}
              >
                {generating ? (
                  <span className="flex items-center justify-center gap-2"><span className="animate-spin">◈</span> Generating API Key…</span>
                ) : (
                  <span className="flex items-center justify-center gap-2"><Key className="w-4 h-4" /> Generate Beta API Key</span>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border p-4" style={{
                  background: "hsl(var(--background))", borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[9px] font-bold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>Your API Key</span>
                    <div className="flex items-center gap-1 font-mono text-[9px]" style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
                      <Clock className="w-3 h-3" /> Valid for Human Proof Beta
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-xs break-all p-2 rounded-lg" style={{
                      background: "hsl(var(--secondary) / 0.5)", color: "hsl(var(--bloom-pink))",
                    }}>{apiKey}</code>
                    <button onClick={handleCopy} className="p-2 rounded-lg transition-all hover:scale-105" style={{
                      background: copied ? "hsl(var(--bloom-cyan) / 0.15)" : "hsl(var(--secondary))",
                      color: copied ? "hsl(var(--bloom-cyan))" : "hsl(var(--foreground))",
                    }}><Copy className="w-4 h-4" /></button>
                  </div>
                  {copied && <p className="font-mono text-[10px] mt-2 animate-fade-in" style={{ color: "hsl(var(--bloom-cyan))" }}>✓ Copied to clipboard</p>}
                </div>
              </div>
            )}
          </div>

          <p className="text-center font-mono text-[10px] text-muted-foreground mt-6">
            Human Proof API — free forever. Identity API — available post-Beta with premium pricing.
            <br />
            OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency · Bern, Switzerland
          </p>
        </div>
      </section>

      {/* ═══════ PAID PLANS ═══════ */}
      <section id="pricing" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-cyan) / 0.03), transparent)",
      }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Paid API Plans
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto mb-6">
              Scale your verification volume with dedicated infrastructure and priority support.
            </p>

            {/* Active plan badge */}
            {isActive && (
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-6" style={{
                background: "hsl(var(--bloom-cyan) / 0.1)",
                border: "1px solid hsl(var(--bloom-cyan) / 0.3)",
              }}>
                <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                <span className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  Active: {tierLabel}
                </span>
              </div>
            )}

            {/* Billing toggle */}
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setBillingCycle("monthly")}
                className="px-4 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all"
                style={{
                  background: billingCycle === "monthly" ? "hsl(var(--primary))" : "transparent",
                  color: billingCycle === "monthly" ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                }}
              >Monthly</button>
              <button
                onClick={() => setBillingCycle("annual")}
                className="px-4 py-1.5 rounded-lg font-mono text-xs font-semibold transition-all"
                style={{
                  background: billingCycle === "annual" ? "hsl(var(--primary))" : "transparent",
                  color: billingCycle === "annual" ? "hsl(var(--primary-foreground))" : "hsl(var(--muted-foreground))",
                }}
              >Annual <span className="text-[9px] ml-1 opacity-70">Save 20%</span></button>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {paidPlans.map((plan) => {
              const isCurrentPlan = isActive && tier === (plan.id === "starter_api" ? "starter" : plan.id === "business_api" ? "business" : plan.id);
              const price = billingCycle === "annual" && plan.priceAnnual ? plan.priceAnnual : plan.priceMonthly;
              const hasAnnual = !!plan.annualPriceId;

              return (
                <div
                  key={plan.id}
                  className="rounded-2xl border p-5 flex flex-col transition-all hover:scale-[1.01]"
                  style={{
                    background: "hsl(var(--card))",
                    borderColor: plan.highlight ? "hsl(var(--bloom-pink) / 0.5)" : isCurrentPlan ? "hsl(var(--bloom-cyan) / 0.5)" : "hsl(var(--border))",
                    boxShadow: plan.highlight ? "0 0 30px hsl(var(--bloom-pink) / 0.1)" : "none",
                  }}
                >
                  {plan.highlight && (
                    <div className="px-2.5 py-0.5 rounded-full font-mono text-[8px] font-bold tracking-widest uppercase self-start mb-3" style={{
                      background: "hsl(var(--bloom-pink))", color: "hsl(var(--bloom-dark))",
                    }}>Most Popular</div>
                  )}
                  {isCurrentPlan && (
                    <div className="px-2.5 py-0.5 rounded-full font-mono text-[8px] font-bold tracking-widest uppercase self-start mb-3" style={{
                      background: "hsl(var(--bloom-cyan))", color: "hsl(var(--bloom-dark))",
                    }}>Current Plan</div>
                  )}

                  <h3 className="font-orbitron text-base font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{plan.name}</h3>
                  <div className="font-mono text-[10px] text-muted-foreground mb-3">{plan.verifications} verifications</div>

                  <div className="flex items-baseline gap-1 mb-4">
                    <span className="font-orbitron text-2xl font-black" style={{ color: "hsl(var(--bloom-pink))" }}>{price}</span>
                    <span className="font-mono text-xs text-muted-foreground">/{billingCycle === "annual" && hasAnnual ? "mo" : "mo"}</span>
                  </div>

                  <ul className="space-y-1.5 mb-5 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="w-3 h-3 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                        <span className="font-mono text-[10px] text-muted-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => handleSubscribe(plan)}
                    disabled={checkoutLoading || isCurrentPlan}
                    className="w-full py-2.5 rounded-xl font-mono text-xs font-bold transition-all hover:scale-[1.02] disabled:opacity-50"
                    style={{
                      background: isCurrentPlan
                        ? "hsl(var(--secondary))"
                        : plan.highlight
                          ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))"
                          : "hsl(var(--primary))",
                      color: isCurrentPlan ? "hsl(var(--muted-foreground))" : "hsl(var(--primary-foreground))",
                    }}
                  >
                    {isCurrentPlan ? "Current Plan" : checkoutLoading ? "Loading…" : "Subscribe"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Analytics Dashboard */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-10">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Basic Analytics Dashboard</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
            Real-time overview of your Human Proof API usage and identity formation progress.
          </p>
        </div>
        <div className="max-w-4xl mx-auto"><AnalyticsDashboard /></div>
      </section>

      {/* Sandbox */}
      <section className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-cyan) / 0.02), transparent)",
      }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Sandbox Environment</h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              Test Human Proof verification live — no API key needed. Uses your real behavioral data.
            </p>
          </div>
          <div className="max-w-2xl mx-auto"><SandboxEnvironment /></div>
        </div>
      </section>

      {/* API Code Example */}
      <section id="api" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Simple Integration</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">One API call — 24 rounds of verification.</p>
        </div>
        <div className="max-w-3xl mx-auto rounded-2xl border overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center gap-2 px-5 py-3 border-b" style={{
            background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
          }}>
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--destructive) / 0.6)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-pink) / 0.5)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan) / 0.5)" }} />
            <span className="ml-3 font-mono text-[10px] text-muted-foreground">verify.ts</span>
          </div>
          <pre className="p-6 overflow-x-auto" style={{ background: "hsl(var(--background))" }}>
            <code className="font-mono text-xs leading-relaxed" style={{ color: "hsl(var(--bloom-cyan) / 0.9)" }}>{codeExample}</code>
          </pre>
        </div>
        <div className="mt-10 grid md:grid-cols-3 gap-5 max-w-3xl mx-auto">
          {[
            { icon: Zap, title: "SDK Support", desc: "JavaScript, Python, Go, Rust, Java" },
            { icon: Shield, title: "Verifiable Billing", desc: "Every API call hashed on-chain — tamper-proof proof" },
            { icon: Globe, title: "Global CDN", desc: "Edge nodes worldwide" },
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

      <AppFooter />
    </div>
  );
}

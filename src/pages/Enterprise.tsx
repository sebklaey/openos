import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Shield, Zap, Globe, Lock, BarChart3, Code, ArrowRight, Building2, Rocket, Crown, Star, Key, FileText, ChevronRight, Users, Server, Clock } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { usePaddleCheckout } from "@/hooks/usePaddleCheckout";

interface Plan {
  name: string;
  tier: string;
  desc: string;
  verifications: string;
  monthlyPrice: string;
  annualPrice: string;
  annualTotal: string;
  monthlyPriceId: string | null;
  annualPriceId: string | null;
  features: string[];
  highlight: boolean;
  icon: typeof Shield;
  scale: string;
}

const plans: Plan[] = [
  {
    name: "Starter API",
    tier: "STARTER",
    desc: "For startups & indie projects",
    verifications: "10,000",
    monthlyPrice: "$99",
    annualPrice: "$79",
    annualTotal: "$948",
    monthlyPriceId: "starter_monthly",
    annualPriceId: "starter_annual",
    features: [
      "7-Round Identity Verification API",
      "REST & WebSocket Endpoints",
      "Sandbox Environment",
      "Community Support",
      "99.5% Uptime SLA",
      "Basic Analytics Dashboard",
    ],
    highlight: false,
    icon: Rocket,
    scale: "1–10 employees",
  },
  {
    name: "Business API",
    tier: "BUSINESS",
    desc: "For growing companies",
    verifications: "100,000",
    monthlyPrice: "$799",
    annualPrice: "$639",
    annualTotal: "$7,668",
    monthlyPriceId: "business_monthly",
    annualPriceId: "business_annual",
    features: [
      "Everything in Starter",
      "Behavioral Pattern Analytics",
      "Webhook Integrations",
      "Priority Support (< 4h)",
      "99.9% Uptime SLA",
      "Custom Branding / White-Label",
      "Multi-Region Deployment",
    ],
    highlight: true,
    icon: Building2,
    scale: "10–200 employees",
  },
  {
    name: "Enterprise Growth",
    tier: "GROWTH",
    desc: "For large organizations",
    verifications: "500,000",
    monthlyPrice: "$3,999",
    annualPrice: "$3,199",
    annualTotal: "$38,388",
    monthlyPriceId: "enterprise_growth_monthly",
    annualPriceId: "enterprise_growth_annual",
    features: [
      "Everything in Business",
      "Dedicated Infrastructure",
      "SOC 2 & GDPR Compliance",
      "Dedicated Account Manager",
      "99.95% Uptime SLA",
      "Custom API Rate Limits",
      "12/5 Enterprise Support",
      "Audit Logging & Reports",
    ],
    highlight: false,
    icon: Shield,
    scale: "200–5,000 employees",
  },
  {
    name: "Enterprise Scale",
    tier: "SCALE",
    desc: "For global corporations",
    verifications: "5,000,000",
    monthlyPrice: "$15,999",
    annualPrice: "$12,799",
    annualTotal: "$153,588",
    monthlyPriceId: "enterprise_scale_monthly",
    annualPriceId: "enterprise_scale_annual",
    features: [
      "Everything in Growth",
      "Multi-Cluster Deployment",
      "On-Premise / Hybrid Cloud",
      "Custom SLA (up to 99.99%)",
      "24/7 Enterprise Support",
      "Geo-Redundant Architecture",
      "Dedicated Security Team",
      "Custom Integration Support",
    ],
    highlight: false,
    icon: Crown,
    scale: "5,000–50,000 employees",
  },
  {
    name: "Enterprise Unlimited",
    tier: "UNLIMITED",
    desc: "For mega-scale platforms — Google, Meta, X class",
    verifications: "Unlimited",
    monthlyPrice: "$79,999",
    annualPrice: "$63,999",
    annualTotal: "$767,988",
    monthlyPriceId: "enterprise_unlimited_monthly",
    annualPriceId: "enterprise_unlimited_annual",
    features: [
      "Everything in Scale",
      "Unlimited Verifications",
      "Dedicated Private Cluster",
      "Full On-Premise Deployment",
      "99.999% Uptime SLA",
      "Custom API / Protocol Design",
      "Executive Success Manager",
      "Platform-Wide Standard Integration",
      "Compliance: SOC 2, ISO 27001, GDPR, HIPAA",
    ],
    highlight: false,
    icon: Star,
    scale: "50,000+ employees",
  },
];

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
  { value: "99.97%", label: "Verification Accuracy" },
  { value: "<200ms", label: "Average Response Time" },
  { value: "50M+", label: "Verifications / Month" },
  { value: "142", label: "Enterprise Clients" },
];

const useCases = [
  { icon: Shield, title: "KYC / AML Compliance", desc: "Behavioral biometric verification for regulated industries. Replaces expensive manual reviews." },
  { icon: Lock, title: "Fraud Prevention", desc: "Real-time detection of bots, fake accounts, and synthetic identities." },
  { icon: Globe, title: "Global Onboarding", desc: "Identity verification without documents — works in any country, on any device." },
  { icon: BarChart3, title: "Continuous Authentication", desc: "Ongoing session verification instead of one-time login checks." },
];

const megaScaleExamples = [
  { company: "Social Platforms", users: "3B+ users", example: "Verify every account as human — eliminate bot armies at scale" },
  { company: "Search & Ad Networks", users: "5B+ queries/day", example: "Ensure ad impressions come from real humans — not click farms" },
  { company: "E-Commerce Giants", users: "500M+ customers", example: "Standard API integration for fraud-free onboarding globally" },
  { company: "Financial Networks", users: "200M+ accounts", example: "Behavioral KYC at scale — no document uploads, instant verification" },
];

const onboardingSteps = [
  {
    step: "01",
    icon: FileText,
    title: "Enterprise Agreement",
    desc: "Select your prepaid plan, sign the enterprise agreement, and complete payment. Your entire term is secured upfront — no recurring billing surprises.",
    time: "Same day",
  },
  {
    step: "02",
    icon: Key,
    title: "API Credentials & Sandbox",
    desc: "Receive your production API keys, sandbox credentials, and dedicated endpoint URLs. Full access to our testing environment with realistic verification flows.",
    time: "Within 1 hour",
  },
  {
    step: "03",
    icon: Users,
    title: "Dedicated Success Team",
    desc: "Your assigned Account Manager and Solutions Engineer schedule a kickoff call. Architecture review, integration planning, and SLA confirmation.",
    time: "Within 24 hours",
  },
  {
    step: "04",
    icon: Code,
    title: "SDK Integration & Testing",
    desc: "Integrate using our SDKs (JavaScript, Python, Go, Rust, Java). Your Solutions Engineer reviews your implementation and optimizes for your traffic patterns.",
    time: "1–5 days",
  },
  {
    step: "05",
    icon: Server,
    title: "Infrastructure Provisioning",
    desc: "For Growth+ plans: dedicated infrastructure is provisioned in your preferred regions. Load testing, failover verification, and monitoring setup.",
    time: "3–7 days",
  },
  {
    step: "06",
    icon: Zap,
    title: "Production Launch",
    desc: "Go live with full support. Real-time monitoring dashboard, alerting, and your dedicated team on standby for the first 30 days post-launch.",
    time: "You choose",
  },
];

export default function Enterprise() {
  const navigate = useNavigate();
  const { openCheckout, loading: checkoutLoading } = usePaddleCheckout();
  const [billing, setBilling] = useState<"monthly" | "annual">("annual");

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
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            }}>
              <span className="text-sm font-bold" style={{ color: "hsl(var(--bloom-dark))" }}>◈</span>
            </div>
            <span className="font-orbitron text-sm font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
              OPEN<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <a href="#pricing" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Pricing</a>
            <a href="#onboarding" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Onboarding</a>
            <a href="#api" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">API</a>
            <a href="#contact" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Contact</a>
            <button
              onClick={() => navigate("/identity")}
              className="font-mono text-xs px-3 py-1.5 rounded-lg border transition-all hover:bg-secondary/50"
              style={{ borderColor: "hsl(var(--bloom-pink) / 0.4)", color: "hsl(var(--bloom-pink))" }}
            >
              ◈ Identity Protocol
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0" style={{
          background: "radial-gradient(ellipse at 30% 20%, hsl(var(--bloom-pink) / 0.08) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, hsl(var(--bloom-cyan) / 0.05) 0%, transparent 60%)",
        }} />
        <div className="relative max-w-7xl mx-auto px-6 py-24 lg:py-32">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-8" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
            }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan))" }} />
              <span className="font-mono text-[10px] font-semibold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                Enterprise Identity API
              </span>
            </div>
            <h1 className="font-orbitron text-4xl lg:text-6xl font-black leading-tight mb-6">
              <span style={{ color: "hsl(var(--foreground))" }}>Human Identity</span>
              <br />
              <span style={{ color: "hsl(var(--bloom-pink))" }}>For Every Scale</span>
            </h1>
            <p className="text-lg lg:text-xl mb-4 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              From startups to platforms with billions of users — the world's first behavioral identity protocol. 
              7-round verification with 100% accuracy.
            </p>
            <p className="text-sm mb-8 font-mono" style={{ color: "hsl(var(--bloom-cyan))" }}>
              All plans are prepaid — 20% below market rate. No recurring billing. No cancellation hassle.
            </p>
            <div className="flex flex-wrap gap-4">
              <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                View Plans <ArrowRight className="w-4 h-4" />
              </a>
              <a href="#onboarding" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-semibold border transition-all hover:scale-105" style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <Rocket className="w-4 h-4" /> How Onboarding Works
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
            </div>
          ))}
        </div>
      </section>

      {/* Use Cases */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Enterprise Use Cases
          </h2>
          <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
            From financial institutions to global platforms — OpenOS Verification secures digital identities at any scale.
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

      {/* Mega-Scale Section */}
      <section className="py-16 border-y" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-12">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Built for Platforms at Any Scale
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
              When Meta implements human verification as standard for 3B+ users, the API must handle it. We're ready.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {megaScaleExamples.map((ex) => (
              <div key={ex.company} className="rounded-xl border p-5" style={{
                background: "hsl(var(--card))",
                borderColor: "hsl(var(--bloom-cyan) / 0.15)",
              }}>
                <div className="font-orbitron text-xs font-bold mb-1" style={{ color: "hsl(var(--bloom-pink))" }}>{ex.company}</div>
                <div className="font-mono text-[10px] mb-3" style={{ color: "hsl(var(--bloom-cyan))" }}>{ex.users}</div>
                <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">{ex.example}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Enterprise Onboarding */}
      <section id="onboarding" className="py-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-6" style={{
              borderColor: "hsl(var(--bloom-pink) / 0.3)",
              background: "hsl(var(--bloom-pink) / 0.05)",
            }}>
              <Rocket className="w-3 h-3" style={{ color: "hsl(var(--bloom-pink))" }} />
              <span className="font-mono text-[10px] font-semibold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-pink))" }}>
                Enterprise Onboarding
              </span>
            </div>
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              From Purchase to Production in Days
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
              A dedicated team guides you through every step. White-glove onboarding for API customers.
            </p>
          </div>

          <div className="max-w-4xl mx-auto">
            {onboardingSteps.map((step, idx) => (
              <div key={step.step} className="flex gap-6 mb-6 last:mb-0">
                {/* Timeline */}
                <div className="flex flex-col items-center">
                  <div className="w-12 h-12 rounded-xl flex items-center justify-center font-orbitron text-sm font-black shrink-0" style={{
                    background: idx === 0 ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" : "hsl(var(--secondary))",
                    color: idx === 0 ? "hsl(var(--bloom-dark))" : "hsl(var(--foreground))",
                  }}>
                    {step.step}
                  </div>
                  {idx < onboardingSteps.length - 1 && (
                    <div className="w-px flex-1 my-2" style={{ background: "hsl(var(--border))" }} />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 rounded-xl border p-5 mb-2" style={{
                  background: "hsl(var(--card))",
                  borderColor: idx === 0 ? "hsl(var(--bloom-pink) / 0.3)" : "hsl(var(--border))",
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <step.icon className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
                      <h3 className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{step.title}</h3>
                    </div>
                    <div className="flex items-center gap-1 font-mono text-[9px] px-2 py-0.5 rounded-full" style={{
                      background: "hsl(var(--bloom-cyan) / 0.1)",
                      color: "hsl(var(--bloom-cyan))",
                    }}>
                      <Clock className="w-2.5 h-2.5" />
                      {step.time}
                    </div>
                  </div>
                  <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.03), transparent)",
      }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-6">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              API Pricing — Prepaid Plans
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto mb-2">
              From indie projects to global mega-platforms. All plans 20% below market rate.
            </p>
          </div>

          {/* Prepay Info Banner */}
          <div className="max-w-3xl mx-auto mb-8 rounded-xl border p-4" style={{
            borderColor: "hsl(var(--bloom-pink) / 0.3)",
            background: "hsl(var(--bloom-pink) / 0.05)",
          }}>
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-pink))" }} />
              <div>
                <h3 className="font-mono text-xs font-bold mb-1" style={{ color: "hsl(var(--bloom-pink))" }}>
                  PREPAID — NOT A SUBSCRIPTION
                </h3>
                <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">
                  All plans are <strong className="text-foreground">prepaid in full</strong> for the selected term (monthly or annual). 
                  This is <strong className="text-foreground">not a subscription</strong> — there is no recurring billing and no automatic renewal. 
                  We offer a <strong className="text-foreground">30-day money-back guarantee</strong> on all plans.{" "}
                  <a href="/refund" className="underline hover:text-foreground transition-colors">See our Refund Policy</a>.
                  At the end of your term, you choose whether to purchase a new term.
                </p>
              </div>
            </div>
          </div>

          {/* Billing Toggle */}
          <div className="flex items-center justify-center gap-3 mb-10">
            <button
              onClick={() => setBilling("monthly")}
              className="font-mono text-xs font-semibold px-4 py-2 rounded-lg transition-all"
              style={{
                background: billing === "monthly" ? "hsl(var(--bloom-pink) / 0.15)" : "transparent",
                color: billing === "monthly" ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                border: `1px solid ${billing === "monthly" ? "hsl(var(--bloom-pink) / 0.4)" : "hsl(var(--border))"}`,
              }}
            >
              1 Month Prepay
            </button>
            <button
              onClick={() => setBilling("annual")}
              className="font-mono text-xs font-semibold px-4 py-2 rounded-lg transition-all relative"
              style={{
                background: billing === "annual" ? "hsl(var(--bloom-cyan) / 0.15)" : "transparent",
                color: billing === "annual" ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                border: `1px solid ${billing === "annual" ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))"}`,
              }}
            >
              12 Months Prepay
              <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-full font-mono text-[8px] font-bold" style={{
                background: "hsl(var(--bloom-cyan))",
                color: "hsl(var(--bloom-dark))",
              }}>
                -20%
              </span>
            </button>
          </div>

          {/* Plan Cards */}
          <div className="grid lg:grid-cols-5 md:grid-cols-2 gap-4">
            {plans.map((plan) => {
              const price = billing === "monthly" ? plan.monthlyPrice : plan.annualPrice;
              const priceId = billing === "monthly" ? plan.monthlyPriceId : plan.annualPriceId;
              const isUnlimited = plan.tier === "UNLIMITED";

              return (
                <div key={plan.name} className="relative rounded-2xl border p-5 flex flex-col transition-all hover:scale-[1.01]" style={{
                  background: plan.highlight ? "hsl(var(--card))" : isUnlimited ? "hsl(var(--card))" : "hsl(var(--background))",
                  borderColor: plan.highlight ? "hsl(var(--bloom-pink) / 0.4)" : isUnlimited ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
                  boxShadow: plan.highlight ? "0 0 40px hsl(var(--bloom-pink) / 0.1)" : isUnlimited ? "0 0 40px hsl(var(--bloom-cyan) / 0.1)" : "none",
                }}>
                  {plan.highlight && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-widest uppercase" style={{
                      background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                      color: "hsl(var(--bloom-dark))",
                    }}>
                      Popular
                    </div>
                  )}
                  {isUnlimited && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-widest uppercase" style={{
                      background: "hsl(var(--bloom-cyan))",
                      color: "hsl(var(--bloom-dark))",
                    }}>
                      Mega-Scale
                    </div>
                  )}

                  <div className="flex items-center gap-2 mb-2">
                    <plan.icon className="w-4 h-4" style={{ color: isUnlimited ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))" }} />
                    <span className="font-mono text-[9px] font-bold tracking-widest" style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
                      {plan.tier}
                    </span>
                  </div>

                  <h3 className="font-orbitron text-sm font-bold mb-0.5" style={{ color: "hsl(var(--foreground))" }}>{plan.name}</h3>
                  <p className="font-mono text-[10px] text-muted-foreground mb-1">{plan.desc}</p>
                  <p className="font-mono text-[9px] mb-3" style={{ color: "hsl(var(--bloom-cyan) / 0.5)" }}>{plan.scale}</p>

                  <div className="flex items-baseline gap-1 mb-0.5">
                    <span className="font-orbitron text-2xl font-black" style={{ color: "hsl(var(--bloom-pink))" }}>
                      {price}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      /mo
                    </span>
                  </div>
                  
                  {billing === "annual" && (
                    <div className="font-mono text-[9px] font-semibold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      {plan.annualTotal} total · paid upfront for 12 months
                    </div>
                  )}
                  {billing === "monthly" && (
                    <div className="font-mono text-[9px] font-semibold mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>
                      {plan.monthlyPrice} paid upfront for 1 month
                    </div>
                  )}

                  <div className="font-mono text-[10px] mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {plan.verifications} verifications/mo
                  </div>

                  <div className="font-mono text-[8px] mb-4 px-2 py-1 rounded-md" style={{
                    background: "hsl(var(--bloom-pink) / 0.08)",
                    color: "hsl(var(--bloom-pink) / 0.8)",
                  }}>
                    PREPAID · 30-DAY GUARANTEE · {billing === "annual" ? "12-MONTH" : "1-MONTH"} TERM
                  </div>

                  <ul className="space-y-1.5 mb-5 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <Check className="w-3 h-3 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                        <span className="font-mono text-[10px] text-muted-foreground leading-relaxed">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    disabled={checkoutLoading}
                    onClick={() => {
                      if (priceId) {
                        openCheckout({ priceId });
                      } else {
                        document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
                      }
                    }}
                    className="w-full py-2.5 rounded-xl font-mono text-[11px] font-bold tracking-wider transition-all hover:scale-[1.02] disabled:opacity-50"
                    style={{
                      background: plan.highlight
                        ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.7))"
                        : isUnlimited
                          ? "linear-gradient(135deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-cyan) / 0.7))"
                          : "hsl(var(--secondary))",
                      color: plan.highlight || isUnlimited ? "hsl(var(--bloom-dark))" : "hsl(var(--foreground))",
                      boxShadow: plan.highlight ? "0 0 20px hsl(var(--bloom-pink) / 0.2)" : isUnlimited ? "0 0 20px hsl(var(--bloom-cyan) / 0.2)" : "none",
                    }}
                  >
                    {isUnlimited ? "Contact Sales →" : `Prepay ${billing === "annual" ? "12 Months" : "1 Month"} →`}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Market Rate Note */}
          <div className="mt-8 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.2)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
            }}>
              <Shield className="w-3.5 h-3.5" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                All prices are 20% below market rate. Annual prepay saves an additional 20%.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* API Code Example */}
      <section id="api" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Simple Integration
          </h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
            One API call — 7 rounds of verification. Results in under 200ms.
          </p>
        </div>
        <div className="max-w-3xl mx-auto rounded-2xl border overflow-hidden" style={{
          borderColor: "hsl(var(--border))",
        }}>
          <div className="flex items-center gap-2 px-5 py-3 border-b" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--border))",
          }}>
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--destructive) / 0.6)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-pink) / 0.5)" }} />
            <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan) / 0.5)" }} />
            <span className="ml-3 font-mono text-[10px] text-muted-foreground">verify.ts</span>
          </div>
          <pre className="p-6 overflow-x-auto" style={{ background: "hsl(var(--background))" }}>
            <code className="font-mono text-xs leading-relaxed" style={{ color: "hsl(var(--bloom-cyan) / 0.9)" }}>
              {codeExample}
            </code>
          </pre>
        </div>

        <div className="mt-10 grid md:grid-cols-3 gap-5 max-w-3xl mx-auto">
          {[
            { icon: Zap, title: "SDK Support", desc: "JavaScript, Python, Go, Rust, Java" },
            { icon: Shield, title: "Verifiable Billing", desc: "Every API call hashed via GaslessText — exact, tamper-proof billing proof" },
            { icon: Globe, title: "Global CDN", desc: "Edge nodes in 40+ regions worldwide" },
          ].map((item) => (
            <div key={item.title} className="text-center p-5 rounded-xl border" style={{
              background: "hsl(var(--card))",
              borderColor: "hsl(var(--border))",
            }}>
              <item.icon className="w-6 h-6 mx-auto mb-3" style={{ color: "hsl(var(--bloom-pink))" }} />
              <h4 className="font-mono text-xs font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{item.title}</h4>
              <p className="font-mono text-[10px] text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="py-20 border-t" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-2xl mx-auto px-6 text-center">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Enterprise Contact
          </h2>
          <p className="font-mono text-sm text-muted-foreground mb-8">
            Custom quote for your organization — from mid-size companies to global mega-platforms.
            Our enterprise team will respond within 24 hours.
          </p>
          <form className="space-y-4 text-left" onSubmit={(e) => e.preventDefault()}>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">Company</label>
                <input className="w-full px-4 py-3 rounded-xl font-mono text-sm border focus:outline-none transition-colors" style={{
                  background: "hsl(var(--input))",
                  borderColor: "hsl(var(--border))",
                  color: "hsl(var(--foreground))",
                }} placeholder="Your company" />
              </div>
              <div>
                <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">Email</label>
                <input type="email" className="w-full px-4 py-3 rounded-xl font-mono text-sm border focus:outline-none transition-colors" style={{
                  background: "hsl(var(--input))",
                  borderColor: "hsl(var(--border))",
                  color: "hsl(var(--foreground))",
                }} placeholder="enterprise@company.com" />
              </div>
            </div>
            <div>
              <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">Estimated Volume</label>
              <select className="w-full px-4 py-3 rounded-xl font-mono text-sm border focus:outline-none transition-colors" style={{
                background: "hsl(var(--input))",
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <option>10,000 – 100,000 verifications / month</option>
                <option>100,000 – 500,000 verifications / month</option>
                <option>500,000 – 5,000,000 verifications / month</option>
                <option>5,000,000 – 50,000,000 verifications / month</option>
                <option>50,000,000 – 500,000,000 verifications / month</option>
                <option>500,000,000+ verifications / month (Unlimited)</option>
              </select>
            </div>
            <div>
              <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">Message</label>
              <textarea rows={4} className="w-full px-4 py-3 rounded-xl font-mono text-sm border focus:outline-none transition-colors resize-none" style={{
                background: "hsl(var(--input))",
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }} placeholder="Describe your use case and scale requirements..." />
            </div>
            <button type="submit" className="w-full py-3.5 rounded-xl font-mono text-sm font-bold tracking-wider transition-all hover:scale-[1.01]" style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: "hsl(var(--bloom-dark))",
              boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.2)",
            }}>
              SEND REQUEST
            </button>
          </form>
        </div>
      </section>

      <AppFooter />
    </div>
  );
}
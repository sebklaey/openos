import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Shield, Zap, Globe, Lock, BarChart3, Code, ArrowRight, Copy } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";

const HASH_PAYMENT_ADDRESS = "0x603dd816082f7b494632C112D40Ed8279d487D39";

/* ── Market-rate benchmarks (per verification) ── */
const MARKET_RATES = {
  starter: 0.15,   // $0.15/verification market avg
  business: 0.12,
  enterprise: 0.08,
};

const DISCOUNT = 0.20; // 20% below market

const plans = [
  {
    name: "Starter API",
    desc: "For startups & small teams",
    verifications: "10,000",
    marketPrice: MARKET_RATES.starter,
    price: +(MARKET_RATES.starter * (1 - DISCOUNT)).toFixed(3),
    hashMonthly: 1200,
    features: [
      "7-Round Identity Verification API",
      "REST & WebSocket Endpoints",
      "Sandbox Environment",
      "Community Support",
      "99.5% Uptime SLA",
      "Basic Analytics Dashboard",
    ],
    highlight: false,
  },
  {
    name: "Business API",
    desc: "For growing companies",
    verifications: "100,000",
    marketPrice: MARKET_RATES.business,
    price: +(MARKET_RATES.business * (1 - DISCOUNT)).toFixed(3),
    hashMonthly: 9600,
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
  },
  {
    name: "Enterprise",
    desc: "For large corporations & institutions",
    verifications: "Unlimited",
    marketPrice: MARKET_RATES.enterprise,
    price: +(MARKET_RATES.enterprise * (1 - DISCOUNT)).toFixed(3),
    hashMonthly: null, // custom
    features: [
      "Everything in Business",
      "Dedicated Infrastructure",
      "On-Premise Option",
      "Custom SLA (up to 99.99%)",
      "Dedicated Account Manager",
      "SOC 2 & GDPR Compliance",
      "Custom API Rate Limits",
      "24/7 Enterprise Support",
    ],
    highlight: false,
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
//   human_proof_hash: "0x7a4d..."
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

export default function Enterprise() {
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);

  const copyAddress = () => {
    navigator.clipboard.writeText(HASH_PAYMENT_ADDRESS);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      {/* Nav */}
      <nav className="border-b sticky top-0 z-50 backdrop-blur-xl" style={{
        borderColor: "hsl(var(--border))",
        background: "hsl(var(--background) / 0.85)",
      }}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-3 group">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            }}>
              <span className="text-sm font-bold" style={{ color: "hsl(var(--bloom-dark))" }}>◈</span>
            </div>
            <span className="font-orbitron text-sm font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
              OPEN<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
            </span>
          </button>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <a href="#pricing" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Pricing</a>
            <a href="#api" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">API Docs</a>
            <a href="#contact" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Contact</a>
            <button onClick={() => navigate("/enterprise/account")} className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg transition-all hover:scale-105" style={{
              background: "hsl(var(--bloom-pink) / 0.1)",
              color: "hsl(var(--bloom-pink))",
              border: "1px solid hsl(var(--bloom-pink) / 0.3)",
            }}>
              My Account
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
              <span style={{ color: "hsl(var(--bloom-pink))" }}>Verification API</span>
            </h1>
            <p className="text-lg lg:text-xl mb-8 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              The world's first behavioral identity protocol. 
              7-round verification with 100% accuracy — no documents, no biometrics, no personal data.{" "}
              <span className="font-semibold" style={{ color: "hsl(var(--bloom-cyan))" }}>20% cheaper than market alternatives.</span>
            </p>
            <div className="flex flex-wrap gap-4">
              <a href="#pricing" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                View Plans <ArrowRight className="w-4 h-4" />
              </a>
              <a href="#api" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-semibold border transition-all hover:scale-105" style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <Code className="w-4 h-4" /> API Documentation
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
            From financial institutions to government agencies — OpenOS Verification secures digital identities worldwide.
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

      {/* Pricing */}
      <section id="pricing" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.03), transparent)",
      }}>
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              API Pricing
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              All prices 20% below market average. Payment in <span style={{ color: "hsl(var(--bloom-cyan))" }}>$HASH</span> Token.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div key={plan.name} className="relative rounded-2xl border p-7 flex flex-col transition-all hover:scale-[1.01]" style={{
                background: plan.highlight ? "hsl(var(--card))" : "hsl(var(--background))",
                borderColor: plan.highlight ? "hsl(var(--bloom-pink) / 0.4)" : "hsl(var(--border))",
                boxShadow: plan.highlight ? "0 0 40px hsl(var(--bloom-pink) / 0.1)" : "none",
              }}>
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full font-mono text-[10px] font-bold tracking-widest uppercase" style={{
                    background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                    color: "hsl(var(--bloom-dark))",
                  }}>
                    Most Popular
                  </div>
                )}
                <h3 className="font-orbitron text-lg font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>{plan.name}</h3>
                <p className="font-mono text-[11px] text-muted-foreground mb-5">{plan.desc}</p>

                <div className="mb-1">
                  <span className="font-mono text-[10px] text-muted-foreground line-through">
                    ${plan.marketPrice.toFixed(3)}
                  </span>
                  <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold" style={{
                    background: "hsl(var(--bloom-cyan) / 0.15)",
                    color: "hsl(var(--bloom-cyan))",
                  }}>
                    -20%
                  </span>
                </div>
                <div className="flex items-baseline gap-1 mb-1">
                  <span className="font-orbitron text-3xl font-black" style={{ color: "hsl(var(--bloom-pink))" }}>
                    {plan.hashMonthly ? `$${plan.price.toFixed(3)}` : "Custom"}
                  </span>
                  {plan.hashMonthly && (
                    <span className="font-mono text-xs text-muted-foreground">/ verification</span>
                  )}
                </div>
                <div className="font-mono text-[11px] mb-6" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  {plan.hashMonthly
                    ? <>{plan.verifications} verifications/mo · <span className="font-bold">{plan.hashMonthly.toLocaleString()} HASH/mo</span></>
                    : <>Unlimited verifications · custom quote</>
                  }
                </div>

                <ul className="space-y-2.5 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                      <span className="font-mono text-[11px] text-muted-foreground">{f}</span>
                    </li>
                  ))}
                </ul>

                <button onClick={() => navigate("/enterprise/account")} className="w-full py-3 rounded-xl font-mono text-xs font-bold tracking-wider transition-all hover:scale-[1.02]" style={{
                  background: plan.highlight
                    ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.7))"
                    : "hsl(var(--secondary))",
                  color: plan.highlight ? "hsl(var(--bloom-dark))" : "hsl(var(--foreground))",
                  boxShadow: plan.highlight ? "0 0 20px hsl(var(--bloom-pink) / 0.2)" : "none",
                }}>
                  {plan.hashMonthly ? "Get API Key →" : "Contact Sales"}
                </button>
              </div>
            ))}
          </div>

          {/* Payment Address */}
          <div className="mt-10 rounded-xl border p-5 max-w-2xl mx-auto text-center" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--border))",
          }}>
            <p className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase mb-2">
              $HASH Payment Address (Base Chain)
            </p>
            <button onClick={copyAddress} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border transition-all hover:scale-[1.02]" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
            }}>
              <code className="font-mono text-xs font-semibold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                {HASH_PAYMENT_ADDRESS}
              </code>
              <Copy className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            {copied && (
              <p className="font-mono text-[10px] mt-2" style={{ color: "hsl(var(--bloom-cyan))" }}>✓ Address copied</p>
            )}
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
            { icon: Shield, title: "On-Chain Proof", desc: "Every verification is anchored on Base Chain" },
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
            Custom quote for your organization. Our enterprise team will respond within 24 hours.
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
                <option>10,000 – 50,000 verifications / month</option>
                <option>50,000 – 100,000 verifications / month</option>
                <option>100,000 – 500,000 verifications / month</option>
                <option>500,000+ verifications / month</option>
              </select>
            </div>
            <div>
              <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">Message</label>
              <textarea rows={4} className="w-full px-4 py-3 rounded-xl font-mono text-sm border focus:outline-none transition-colors resize-none" style={{
                background: "hsl(var(--input))",
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }} placeholder="Describe your use case..." />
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

      {/* Footer */}
      <footer className="border-t py-8" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <span className="font-mono text-[10px] text-muted-foreground">
            © 2025 OpenOS · Human Identity Protocol · BSL-1.1 License
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            Powered by <span style={{ color: "hsl(var(--bloom-cyan))" }}>Base Chain</span> · Paid in <span style={{ color: "hsl(var(--bloom-pink))" }}>$HASH</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
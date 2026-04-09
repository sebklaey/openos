import { useState } from "react";
import web4Logo from "@/assets/web4-logo.png";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { useNavigate } from "react-router-dom";
import { Check, Shield, Zap, Globe, Lock, BarChart3, Code, ArrowRight, Key, Copy, Clock } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import ShieldHero from "@/components/ShieldHero";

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
  { value: "24", label: "Verification Rounds" },
  { value: "<500ms", label: "Average Response Time" },
  { value: "E-DNA", label: "Behavioral Biometrics" },
  { value: "Base L2", label: "On-Chain Anchoring" },
];

const useCases = [
  { icon: Shield, title: "KYC / AML Compliance", desc: "Behavioral biometric verification for regulated industries. Replaces expensive manual reviews." },
  { icon: Lock, title: "Fraud Prevention", desc: "Real-time detection of bots, fake accounts, and synthetic identities." },
  { icon: Globe, title: "Global Onboarding", desc: "Identity verification without documents — works in any country, on any device." },
  { icon: BarChart3, title: "Continuous Authentication", desc: "Ongoing session verification instead of one-time login checks." },
];

const betaFeatures = [
  "24-Round Identity Verification API",
  "REST Endpoints",
  "Sandbox Environment",
  "Unlimited API Calls — Free Forever",
  "Community Support",
  "Basic Analytics Dashboard",
  "On-Chain Proof Anchoring (Base L2)",
];

function generateMockKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  let key = "openos_beta_";
  for (let i = 0; i < 32; i++) {
    key += chars[Math.floor(Math.random() * chars.length)];
  }
  return key;
}

export default function Enterprise() {
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const chain = gv?.chain;
  const proof = gv?.edna?.proof;
  const isRecognized = chain?.phase === "recognized";
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);

  const handleGenerateKey = () => {
    setGenerating(true);
    setTimeout(() => {
      setApiKey(generateMockKey());
      setGenerating(false);
    }, 1500);
  };

  const handleCopy = () => {
    if (apiKey) {
      navigator.clipboard.writeText(apiKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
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
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <a href="#api-key" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Get API Key</a>
            <a href="#api" className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">API Docs</a>
            <button
              onClick={() => navigate("/stats")}
              className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Stats
            </button>
            <button
              onClick={() => navigate("/identity")}
              className="font-mono text-xs px-3 py-1.5 rounded-lg border transition-all hover:bg-secondary/50"
              style={{ borderColor: "hsl(var(--bloom-pink) / 0.4)", color: "hsl(var(--bloom-pink))" }}
            >
              ◈ Identity Protocol
            </button>
            <button
              onClick={() => navigate("/human")}
              className="font-mono text-xs px-3 py-1.5 rounded-lg border transition-all hover:scale-105"
              style={{ borderColor: "hsl(var(--bloom-cyan) / 0.5)", color: "hsl(var(--bloom-cyan))", background: "hsl(var(--bloom-cyan) / 0.08)" }}
            >
              ✦ Human Proof
            </button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0" style={{
          background: "radial-gradient(ellipse at 30% 20%, hsl(var(--bloom-pink) / 0.08) 0%, transparent 60%), radial-gradient(ellipse at 70% 80%, hsl(var(--bloom-cyan) / 0.05) 0%, transparent 60%)",
        }} />

        {/* Animated Shield */}
        <ShieldHero isHumanRecognized={isRecognized} identityId={chain?.displayId || ""} />

        <div className="relative max-w-7xl mx-auto px-6 pb-24">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-8" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              background: "hsl(var(--bloom-cyan) / 0.05)",
            }}>
              <div className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
              <span className="font-mono text-[10px] font-semibold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                Free Forever — Identity is Payment
              </span>
            </div>
            <h1 className="font-orbitron text-4xl lg:text-6xl font-black leading-tight mb-6">
              <span style={{ color: "hsl(var(--foreground))" }}>OpenAPI</span>
              <br />
              <span style={{ color: "hsl(var(--bloom-pink))" }}>Free Forever</span>
            </h1>
            <p className="text-lg lg:text-xl mb-4 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              The world's first behavioral identity protocol.
              24-round verification powered by E-DNA biometrics.
              Every data point signed on-chain via GaslessText — free forever.
            </p>
            <p className="text-sm mb-8 font-mono" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Free API access — forever. No credits, no limits. You verify humans, identity data is signed &amp; verified live on blockchain.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a href="#api-key" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                Get Free API Key <Key className="w-4 h-4" />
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
            </div>
          ))}
        </div>
      </section>

      {/* Use Cases */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Use Cases
          </h2>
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

      {/* Free API Key Section */}
      <section id="api-key" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.03), transparent)",
      }}>
        <div className="max-w-2xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Get Your Free API Key
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              No credit card. No signup. Just click and start building.
            </p>
          </div>

          <div className="rounded-2xl border p-6" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--bloom-pink) / 0.3)",
            boxShadow: "0 0 40px hsl(var(--bloom-pink) / 0.08)",
          }}>
            {/* Beta Badge */}
            <div className="flex items-center gap-2 mb-4">
              <div className="px-2.5 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-widest uppercase" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                color: "hsl(var(--bloom-dark))",
              }}>
                Public Beta
              </div>
              <span className="font-mono text-[10px] text-muted-foreground">Free for everyone</span>
            </div>

            <h3 className="font-orbitron text-lg font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>
              OpenAPI — Beta Access
            </h3>
            <p className="font-mono text-[11px] text-muted-foreground mb-4">
              1 month · 1,000 API calls · Rate limited · Renewable
            </p>

            {/* Features */}
            <ul className="space-y-2 mb-6">
              {betaFeatures.map((f) => (
                <li key={f} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                  <span className="font-mono text-[11px] text-muted-foreground leading-relaxed">{f}</span>
                </li>
              ))}
            </ul>

            {/* Price */}
            <div className="flex items-baseline gap-2 mb-6">
              <span className="font-orbitron text-3xl font-black" style={{ color: "hsl(var(--bloom-cyan))" }}>$0</span>
              <span className="font-mono text-sm text-muted-foreground">/month</span>
              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full ml-2" style={{
                background: "hsl(var(--bloom-cyan) / 0.1)",
                color: "hsl(var(--bloom-cyan))",
              }}>
                No credit card
              </span>
            </div>

            {/* API Key Generation */}
            {!apiKey ? (
              <button
                onClick={handleGenerateKey}
                disabled={generating}
                className="w-full py-3.5 rounded-xl font-mono text-sm font-bold tracking-wider transition-all hover:scale-[1.02] disabled:opacity-60"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                  color: "hsl(var(--bloom-dark))",
                  boxShadow: "0 0 25px hsl(var(--bloom-pink) / 0.25)",
                }}
              >
                {generating ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="animate-spin">◈</span> Generating API Key…
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <Key className="w-4 h-4" /> Generate Free API Key
                  </span>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border p-4" style={{
                  background: "hsl(var(--background))",
                  borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[9px] font-bold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      Your API Key
                    </span>
                    <div className="flex items-center gap-1 font-mono text-[9px]" style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
                      <Clock className="w-3 h-3" />
                      Expires in 30 days
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-xs break-all p-2 rounded-lg" style={{
                      background: "hsl(var(--secondary) / 0.5)",
                      color: "hsl(var(--bloom-pink))",
                    }}>
                      {apiKey}
                    </code>
                    <button
                      onClick={handleCopy}
                      className="p-2 rounded-lg transition-all hover:scale-105"
                      style={{
                        background: copied ? "hsl(var(--bloom-cyan) / 0.15)" : "hsl(var(--secondary))",
                        color: copied ? "hsl(var(--bloom-cyan))" : "hsl(var(--foreground))",
                      }}
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  {copied && (
                    <p className="font-mono text-[10px] mt-2 animate-fade-in" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      ✓ Copied to clipboard
                    </p>
                  )}
                </div>

                <div className="rounded-lg p-3" style={{
                  background: "hsl(var(--bloom-pink) / 0.05)",
                  border: "1px solid hsl(var(--bloom-pink) / 0.15)",
                }}>
                  <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">
                    <strong style={{ color: "hsl(var(--bloom-pink))" }}>⚡ Beta Limits:</strong> 1,000 calls/month · 10 calls/minute rate limit · Key valid for 30 days · Renewable after expiry.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Future pricing note */}
          <p className="text-center font-mono text-[10px] text-muted-foreground mt-6">
            Paid plans with higher limits will be available after beta.
            <br />
            OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency · Bern, Switzerland
          </p>
        </div>
      </section>

      {/* API Code Example */}
      <section id="api" className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Simple Integration
          </h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
            One API call — 24 rounds of verification.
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
            { icon: Shield, title: "Verifiable Billing", desc: "Every API call hashed on-chain — tamper-proof proof" },
            { icon: Globe, title: "Global CDN", desc: "Edge nodes worldwide" },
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

      <AppFooter />
    </div>
  );
}

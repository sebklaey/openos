import { useState, useEffect } from "react";
import web4Logo from "@/assets/web4-logo.png";
import { useGlobalVerification } from "@/components/GlobalVerification";
import { useNavigate } from "react-router-dom";
import { Check, Shield, Zap, Globe, Code, Key, Copy, Clock, ArrowRight, Layers, Server, BarChart3 } from "lucide-react";
import HamburgerMenu from "@/components/HamburgerMenu";
import AppFooter from "@/components/AppFooter";
import ShieldHero from "@/components/ShieldHero";
import SandboxEnvironment from "@/components/SandboxEnvironment";

const sdkExample = `<!-- 1. Add the SDK -->
<script src="https://openos.lovable.app/edna-sdk.js"></script>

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
  "https://openos.lovable.app/functions/v1/verify-chain",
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
  { value: "1 Tag", label: "Integration", sub: "script src — fertig" },
  { value: "0", label: "User-Daten", sub: "Nur Hashes & Signaturen" },
  { value: "3s", label: "Chain Blocks", sub: "Alle 3 Sekunden signiert" },
  { value: "FREE", label: "1'000/Monat", sub: "Dann $0.001 pro Verifikation" },
];

const useCases = [
  { icon: Shield, title: "Login-Schutz", desc: "Ersetze CAPTCHAs durch kontinuierliche, unsichtbare Human-Proof-Verifikation." },
  { icon: Globe, title: "KYC ohne Dokumente", desc: "Verhaltensbasierte Identität — funktioniert weltweit, auf jedem Gerät." },
  { icon: Layers, title: "Fraud Prevention", desc: "Echtzeit-Erkennung von Bots, Fake-Accounts und synthetischen Identitäten." },
  { icon: BarChart3, title: "Continuous Auth", desc: "Nicht nur beim Login — jede Sekunde der Session wird verifiziert." },
];

const pricingTiers = [
  { calls: "0 – 1'000", price: "Gratis", note: "Perfekt zum Testen & Starten" },
  { calls: "1'001 – 50'000", price: "$0.001", note: "Pro Verifikation" },
  { calls: "50'001 – 500'000", price: "$0.0008", note: "Volumenrabatt" },
  { calls: "500'001 – 5M", price: "$0.0005", note: "Wachstum" },
  { calls: "5M+", price: "Custom", note: "Enterprise SLA · Kontakt" },
];

export default function Enterprise() {
  const navigate = useNavigate();
  const gv = useGlobalVerification();
  const chain = gv?.chain;
  const isRecognized = chain?.phase === "recognized";
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState<"sdk" | "api">("sdk");

  const handleGenerateKey = () => {
    setGenerating(true);
    const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    let key = "openos_";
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

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      {/* Nav */}
      <nav className="border-b sticky top-0 z-50 backdrop-blur-xl" style={{
        borderColor: "hsl(var(--border))",
        background: "hsl(var(--background) / 0.85)",
      }}>
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={web4Logo} alt="OpenOS" width={48} height={48} className="shrink-0" />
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
                Infrastructure Protocol · Not a Product
              </span>
            </div>
            <h1 className="font-orbitron text-4xl lg:text-6xl font-black leading-tight mb-6">
              <span style={{ color: "hsl(var(--foreground))" }}>Human Identity</span>
              <br />
              <span style={{ color: "hsl(var(--bloom-pink))" }}>Infrastructure</span>
            </h1>
            <p className="text-lg lg:text-xl mb-4 leading-relaxed" style={{ color: "hsl(var(--muted-foreground))" }}>
              Ein Script-Tag. Keine Abhängigkeiten. Beweist Menschlichkeit und baut kryptographische Identität — auf jedem Gerät, auf jeder Plattform.
            </p>
            <p className="text-sm mb-8 font-mono" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Du baust nicht Facebook. Du baust TCP/IP für Identität.
            </p>
            <div className="flex flex-wrap gap-4 justify-center">
              <a href="#get-started" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105" style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.8))",
                color: "hsl(var(--bloom-dark))",
                boxShadow: "0 0 30px hsl(var(--bloom-pink) / 0.3)",
              }}>
                Jetzt starten — Gratis <ArrowRight className="w-4 h-4" />
              </a>
              <a href="#integration" className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-semibold border transition-all hover:scale-105" style={{
                borderColor: "hsl(var(--border))",
                color: "hsl(var(--foreground))",
              }}>
                <Code className="w-4 h-4" /> Integration ansehen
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

      {/* Architecture */}
      <section className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-14">
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>Protokoll-Architektur</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-2xl mx-auto">
            OpenOS ist eine Schicht — nicht eine App. Du berührst niemals User-Daten. Nur Hashes und Signaturen.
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
              Von Banken bis Startups — OpenOS verifiziert digitale Identitäten als unsichtbare Infrastruktur.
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
          <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>3 Minuten Integration</h2>
          <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">Ein Script-Tag. Eine Zeile Code. Fertig.</p>
        </div>

        {/* Tab Toggle */}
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
            { icon: Zap, title: "Zero Dependencies", desc: "Kein npm install. Ein Script-Tag — fertig." },
            { icon: Shield, title: "Privacy by Design", desc: "Keine User-Daten. Nur Hashes & Signaturen." },
            { icon: Server, title: "Regulatorisch sauber", desc: "Kein Datenprozessor. DSGVO-kompatibel." },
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

      {/* Pricing — ONE PLAN that scales */}
      <section id="pricing" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-cyan) / 0.03), transparent)",
      }}>
        <div className="max-w-4xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Ein Plan. Skaliert mit dir.
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              Starte gratis. Zahle nur was du brauchst. Keine Stufen, keine Tricks.
            </p>
          </div>

          <div className="rounded-2xl border overflow-hidden" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--bloom-cyan) / 0.3)",
            boxShadow: "0 0 60px hsl(var(--bloom-cyan) / 0.06)",
          }}>
            {/* Header */}
            <div className="p-6 border-b text-center" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-4" style={{
                background: "hsl(var(--bloom-cyan) / 0.1)",
                border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
              }}>
                <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  🌱 1'000 Verifikationen/Monat GRATIS
                </span>
              </div>
              <h3 className="font-orbitron text-xl font-bold mb-1" style={{ color: "hsl(var(--foreground))" }}>
                OpenOS Human Proof API
              </h3>
              <p className="font-mono text-[11px] text-muted-foreground">
                Pay-as-you-grow · Keine Mindestlaufzeit · Jederzeit kündbar
              </p>
            </div>

            {/* Pricing Table */}
            <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
              {pricingTiers.map((tier, i) => (
                <div key={tier.calls} className="flex items-center justify-between px-6 py-4 transition-all hover:bg-secondary/20">
                  <div>
                    <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{tier.calls}</span>
                    <span className="font-mono text-[10px] text-muted-foreground ml-2">Calls/Monat</span>
                  </div>
                  <div className="text-right">
                    <span className="font-orbitron text-lg font-black" style={{
                      color: i === 0 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
                    }}>{tier.price}</span>
                    <div className="font-mono text-[9px] text-muted-foreground">{tier.note}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Features */}
            <div className="p-6 border-t" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {[
                  "EDNA SDK inklusive",
                  "Verify-Chain API",
                  "Human Proof Seal",
                  "On-Chain Anchoring",
                  "Analytics Dashboard",
                  "Sandbox Environment",
                  "Unbegrenzte Domains",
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
            Alle Features in jedem Tier. Du zahlst nur für Volumen — nicht für Funktionen.
          </p>
        </div>
      </section>

      {/* Get Started — API Key */}
      <section id="get-started" className="py-20" style={{
        background: "linear-gradient(180deg, transparent, hsl(var(--bloom-pink) / 0.03), transparent)",
      }}>
        <div className="max-w-2xl mx-auto px-6">
          <div className="text-center mb-10">
            <h2 className="font-orbitron text-2xl lg:text-3xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
              Jetzt starten
            </h2>
            <p className="font-mono text-sm text-muted-foreground max-w-xl mx-auto">
              API Key generieren. SDK einbinden. Fertig.
            </p>
          </div>

          <div className="rounded-2xl border p-6" style={{
            background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
          }}>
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
                  <span className="flex items-center justify-center gap-2"><span className="animate-spin">◈</span> Generating…</span>
                ) : (
                  <span className="flex items-center justify-center gap-2"><Key className="w-4 h-4" /> API Key generieren — Gratis</span>
                )}
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border p-4" style={{
                  background: "hsl(var(--background))", borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[9px] font-bold tracking-widest uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>Dein API Key</span>
                    <div className="flex items-center gap-1 font-mono text-[9px]" style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
                      <Clock className="w-3 h-3" /> 1'000 Calls/Monat gratis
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
                  {copied && <p className="font-mono text-[10px] mt-2 animate-fade-in" style={{ color: "hsl(var(--bloom-cyan))" }}>✓ Copied</p>}
                </div>
                <div className="rounded-lg p-3" style={{
                  background: "hsl(var(--bloom-cyan) / 0.05)",
                  border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
                }}>
                  <p className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    Nächster Schritt: Füge <code className="px-1 py-0.5 rounded" style={{ background: "hsl(var(--bloom-dark) / 0.3)" }}>&lt;script src="https://openos.lovable.app/edna-sdk.js"&gt;</code> in deine Seite ein.
                  </p>
                </div>
              </div>
            )}
          </div>

          <p className="text-center font-mono text-[10px] text-muted-foreground mt-6">
            OpenOS Protocol · Human Identity Infrastructure
            <br />
            © {new Date().getFullYear()} Sebastian Kläy · SEBKLAEY mint hash Agency · Bern, Switzerland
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
              Teste Human Proof Verifikation live — kein API Key nötig.
            </p>
          </div>
          <div className="max-w-2xl mx-auto"><SandboxEnvironment /></div>
        </div>
      </section>

      <AppFooter />
    </div>
  );
}

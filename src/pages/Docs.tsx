/**
 * Developer Documentation — OpenOS EDNA Infrastructure
 * Integration guide for third-party developers.
 */
import { useState } from "react";
import { Copy, Check, ExternalLink, Shield, Zap, Globe, CreditCard, LayoutDashboard, LogIn } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";
import { useGlobalVerification } from "@/components/GlobalVerification";
import Dashboard from "@/pages/Dashboard";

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

  // EDNA ID recognized → show Dashboard directly
  if (isRecognized) {
    return <Dashboard />;
  }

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
          <button
            onClick={() => navigate("/login")}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-primary/40 bg-primary/10 text-sm font-medium text-primary hover:bg-primary/20 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Login with EDNA ID
          </button>
        </div>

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
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">Infrastruktur-Pricing</h2>
              <p className="text-muted-foreground">
                Start free. Scale when you grow. Always cheaper than the alternative.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Free */}
              <div className="rounded-xl border border-border/30 bg-card/50 p-6 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">Free</h3>
                  <p className="text-3xl font-bold">$0</p>
                  <p className="text-sm text-muted-foreground">100 verifications/month</p>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Human Proof API</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> SDK + Seal Badge</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Sandbox Environment</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Community Support</li>
                </ul>
              </div>

              {/* Starter */}
              <div className="rounded-xl border-2 border-primary bg-card/50 p-6 space-y-4 relative">
                <div className="absolute -top-3 left-4 bg-primary text-primary-foreground text-xs font-bold px-3 py-1 rounded-full">
                  POPULAR
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">Starter</h3>
                  <p className="text-3xl font-bold">$99<span className="text-base font-normal text-muted-foreground">/mo</span></p>
                  <p className="text-sm text-muted-foreground">10,000 verifications/month</p>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Human Proof + Identity API</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> REST & WebSocket</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Identity Levels (A+ to C)</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Usage Dashboard</li>
                </ul>
              </div>

              {/* Business */}
              <div className="rounded-xl border border-border/30 bg-card/50 p-6 space-y-4">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold">Business</h3>
                  <p className="text-3xl font-bold">$799<span className="text-base font-normal text-muted-foreground">/mo</span></p>
                  <p className="text-sm text-muted-foreground">100,000 verifications/month</p>
                </div>
                <ul className="space-y-2 text-sm">
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Behavioral Analytics</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Priority Support</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> White-Label Option</li>
                  <li className="flex items-center gap-2"><Check className="w-4 h-4 text-green-400" /> Webhook Integrations</li>
                </ul>
              </div>
            </div>

            {/* Enterprise Tiers */}
            <div className="rounded-xl border border-border/30 bg-card/50 p-6 space-y-4">
              <h3 className="font-semibold">Enterprise Plans</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                <div className="rounded-lg border border-border/40 p-4 space-y-2" style={{ background: "hsl(var(--background))" }}>
                  <p className="font-semibold">Growth</p>
                  <p className="text-xl font-bold">$3,999<span className="text-xs font-normal text-muted-foreground">/mo</span></p>
                  <p className="text-muted-foreground">1M verifications · Dedicated infra · Custom SLA</p>
                </div>
                <div className="rounded-lg border border-border/40 p-4 space-y-2" style={{ background: "hsl(var(--background))" }}>
                  <p className="font-semibold">Scale</p>
                  <p className="text-xl font-bold">$15,999<span className="text-xs font-normal text-muted-foreground">/mo</span></p>
                  <p className="text-muted-foreground">10M verifications · Multi-region · On-premise</p>
                </div>
                <div className="rounded-lg border border-border/40 p-4 space-y-2" style={{ background: "hsl(var(--background))" }}>
                  <p className="font-semibold">Unlimited</p>
                  <p className="text-xl font-bold">$79,999<span className="text-xs font-normal text-muted-foreground">/mo</span></p>
                  <p className="text-muted-foreground">Unlimited · Dedicated cluster · 99.99% SLA</p>
                </div>
              </div>
              <a href="mailto:hello@openos.space" className="block text-center text-sm font-medium text-primary hover:underline">
                Contact Sales →
              </a>
            </div>
          </div>
        )}
      </div>
    </PageLayout>
  );
}

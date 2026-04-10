/**
 * KLAEY Pay Embed — instructions page for integrating the pay button on external websites.
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import PageLayout from "@/components/PageLayout";

export default function Embed() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();
  const [amount, setAmount] = useState("10");
  const [label, setLabel] = useState("Pay with KLAEY Pay");

  const addr = chain.userWalletAddress || "0xYOUR_WALLET_ADDRESS";

  const scriptTag = `<script src="https://openos.lovable.app/klaey-pay.js"><\/script>`;
  const htmlSnippet = `<div data-klaey-pay="${addr}" data-amount="${amount}" data-label="${label}"></div>`;
  const fullSnippet = `<!-- KLAEY Pay Button -->\n${scriptTag}\n${htmlSnippet}`;

  const jsSnippet = `<script src="https://openos.lovable.app/klaey-pay.js"><\/script>
<script>
  KlaeyPay.createButton({
    to: "${addr}",
    amount: "${amount}",
    label: "${label}"
  }, document.getElementById("my-pay-btn"));
<\/script>
<div id="my-pay-btn"></div>`;

  const [copied, setCopied] = useState<string | null>(null);

  const copy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate("/wallet")}
            className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Wallet
          </button>
          <div className="text-center">
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-pink))" }}>
              💳 KLAEY Pay Integration
            </div>
          </div>
          <div />
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 py-6 space-y-6">
        {/* Intro */}
        <div
          className="rounded-2xl border p-6 text-center"
          style={{
            borderColor: "hsl(var(--bloom-pink) / 0.2)",
            background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.06), hsl(var(--bloom-cyan) / 0.03))",
          }}
        >
          <div className="font-display text-2xl font-bold mb-2" style={{ color: "hsl(var(--bloom-pink))" }}>
            Pay with KLAEY Pay
          </div>
          <p className="font-mono text-xs text-muted-foreground max-w-md mx-auto">
            Add a payment button to your website. Your visitors can send you HASH tokens (1:1 USD) directly.
          </p>
        </div>

        {/* Config */}
        <div className="rounded-xl border p-5 space-y-4" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
            ⚙️ CONFIGURATION
          </div>

          <div>
            <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Your Wallet Address</label>
            <div
              className="font-mono text-[11px] break-all rounded-lg px-3 py-2 border"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                background: "hsl(var(--bloom-cyan) / 0.04)",
                color: "hsl(var(--bloom-cyan))",
              }}
            >
              {addr}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Amount (HASH)</label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-background border rounded-lg px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                style={{ borderColor: "hsl(var(--border))" }}
              />
            </div>
            <div>
              <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Button Text</label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="w-full bg-background border rounded-lg px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                style={{ borderColor: "hsl(var(--border))" }}
              />
            </div>
          </div>
        </div>

        {/* Preview */}
        <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
            👁️ PREVIEW
          </div>
          <div className="flex justify-center py-4">
            <div className="inline-block">
              <a
                href={`/wallet?to=${addr}&amount=${amount}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-[13px] font-bold tracking-wide no-underline transition-transform hover:-translate-y-0.5 active:scale-[0.97]"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                  color: "hsl(var(--bloom-dark))",
                  boxShadow: "0 4px 20px hsl(var(--bloom-pink) / 0.3)",
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" />
                </svg>
                {label}
              </a>
              <div className="font-mono text-[9px] text-muted-foreground text-center mt-1 opacity-70">
                Powered by KLAEY Pay · 1 Token = $1 USD
              </div>
            </div>
          </div>
        </div>

        {/* HTML Snippet */}
        <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center justify-between">
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
              📋 HTML EMBED CODE
            </div>
            <button
              onClick={() => copy(fullSnippet, "html")}
              className="font-mono text-[9px] font-bold px-3 py-1 rounded-lg border transition-all active:scale-95"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                background: "hsl(var(--bloom-cyan) / 0.1)",
                color: "hsl(var(--bloom-cyan))",
              }}
            >
              {copied === "html" ? "✓ COPIED" : "COPY"}
            </button>
          </div>
          <pre
            className="font-mono text-[11px] leading-relaxed rounded-lg p-4 overflow-x-auto whitespace-pre-wrap"
            style={{
              background: "hsl(var(--bloom-dark))",
              color: "hsl(var(--bloom-cyan))",
              border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
            }}
          >
            {fullSnippet}
          </pre>
        </div>

        {/* JS API Snippet */}
        <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="flex items-center justify-between">
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
              🔧 JAVASCRIPT API
            </div>
            <button
              onClick={() => copy(jsSnippet, "js")}
              className="font-mono text-[9px] font-bold px-3 py-1 rounded-lg border transition-all active:scale-95"
              style={{
                borderColor: "hsl(var(--bloom-pink) / 0.3)",
                background: "hsl(var(--bloom-pink) / 0.1)",
                color: "hsl(var(--bloom-pink))",
              }}
            >
              {copied === "js" ? "✓ COPIED" : "COPY"}
            </button>
          </div>
          <pre
            className="font-mono text-[11px] leading-relaxed rounded-lg p-4 overflow-x-auto whitespace-pre-wrap"
            style={{
              background: "hsl(var(--bloom-dark))",
              color: "hsl(var(--bloom-pink))",
              border: "1px solid hsl(var(--bloom-pink) / 0.15)",
            }}
          >
            {jsSnippet}
          </pre>
        </div>

        {/* Features */}
        <div className="rounded-xl border p-5 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
          <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
            ✨ FEATURES
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: "🔗", text: "On-Chain on Base" },
              { icon: "💵", text: "1:1 USD Stablecoin" },
              { icon: "📱", text: "QR Code & Camera" },
              { icon: "⚡", text: "Instant Payment" },
              { icon: "🌍", text: "Available Worldwide" },
              { icon: "🔒", text: "No Registration" },
            ].map((f) => (
              <div
                key={f.text}
                className="flex items-center gap-2 rounded-lg px-3 py-2 border"
                style={{ borderColor: "hsl(var(--border) / 0.5)" }}
              >
                <span>{f.icon}</span>
                <span className="font-mono text-[10px]">{f.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

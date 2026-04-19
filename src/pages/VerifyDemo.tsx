/**
 * VerifyDemo — Live demonstration of the OpenOS Verify Embed SDK.
 * Shows platforms how to integrate /verify via iframe + receive proof JSON.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useState } from "react";
import PageLayout from "@/components/PageLayout";
import { Copy, Check, ShieldCheck } from "lucide-react";

const SNIPPET = `<!-- 1. Drop a container -->
<div id="openos-verify"></div>

<!-- 2. Load the SDK -->
<script src="https://openos.space/verify-embed.js"></script>

<!-- 3. Mount + receive proof -->
<script>
  OpenOSVerify.mount("#openos-verify", {
    onVerified: (proof) => {
      // proof = {
      //   identityHash: "0x…",
      //   smartWallet:  "0x…",
      //   signature:    "0x…",   // EIP-712 signed locally
      //   confidence:   0.91,
      //   classification: "human",
      //   timestamp:    1729344123,
      //   protocol:     "OpenOS-Verify-v1"
      // }
      console.log("Verified human:", proof);
      // Send to your backend, validate signature offline,
      // or simply trust the iframe origin. 100% client-side.
    },
  });
</script>`;

export default function VerifyDemo() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [proof, setProof] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Listen for the proof postMessage from the /verify iframe
    const onMessage = (e: MessageEvent) => {
      if (!e.data || e.data.type !== "openos-verify:verified") return;
      setProof(e.data.proof);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const copy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <PageLayout title="Verify Embed Demo" subtitle="Live integration example" maxWidth="max-w-6xl">
      <div className="space-y-8 py-6">
        {/* Hero */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full" style={{
            background: "hsl(var(--bloom-cyan) / 0.1)",
            border: "1px solid hsl(var(--bloom-cyan) / 0.3)",
          }}>
            <ShieldCheck className="w-3.5 h-3.5" style={{ color: "hsl(var(--bloom-cyan))" }} />
            <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              100% CLIENT-SIDE · ZERO INFRA · FREE FOREVER
            </span>
          </div>
          <h2 className="text-2xl md:text-3xl font-bold">Embed Human Verification in 3 Lines</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto text-sm">
            The iframe below is the live <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-muted">/verify</code> page.
            Move your mouse, scroll, or interact — once you cross the human-confidence threshold, an EIP-712 signed proof is
            posted to this parent window.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Live iframe */}
          <div className="space-y-3">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">1. Live Embed</h3>
            <div ref={containerRef} className="rounded-2xl border overflow-hidden" style={{
              background: "hsl(var(--card))",
              borderColor: "hsl(var(--bloom-cyan) / 0.3)",
              minHeight: 480,
            }}>
              <iframe
                src="/verify"
                title="OpenOS Verify"
                className="w-full"
                style={{ height: 480, border: 0, display: "block" }}
                allow="cross-origin-isolated"
              />
            </div>
            <p className="text-[10px] font-mono text-muted-foreground">
              ↑ This iframe loads <code>/verify</code>. Interact with it to generate a proof.
            </p>
          </div>

          {/* Proof JSON */}
          <div className="space-y-3">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">2. Received Proof</h3>
            <div className="rounded-2xl border p-5" style={{
              background: "hsl(var(--card))",
              borderColor: proof ? "hsl(var(--bloom-cyan) / 0.5)" : "hsl(var(--border))",
              minHeight: 480,
            }}>
              {proof ? (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full" style={{
                      background: "hsl(var(--bloom-cyan) / 0.15)",
                    }}>
                      <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
                      <span className="font-mono text-[9px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                        ✓ HUMAN VERIFIED
                      </span>
                    </div>
                    <button
                      onClick={() => copy(JSON.stringify(proof, null, 2))}
                      className="flex items-center gap-1 px-2 py-1 rounded-md font-mono text-[10px] hover:bg-muted/50 transition-colors"
                    >
                      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copied ? "copied" : "copy"}
                    </button>
                  </div>
                  <pre className="font-mono text-[11px] leading-relaxed text-foreground overflow-x-auto whitespace-pre-wrap break-all">
                    {JSON.stringify(proof, null, 2)}
                  </pre>
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <div className="w-12 h-12 rounded-full border-2 border-dashed flex items-center justify-center mb-3" style={{
                    borderColor: "hsl(var(--muted-foreground) / 0.3)",
                  }}>
                    <ShieldCheck className="w-5 h-5 text-muted-foreground/50" />
                  </div>
                  <p className="font-mono text-xs text-muted-foreground">
                    Waiting for verification…
                  </p>
                  <p className="font-mono text-[10px] text-muted-foreground/70 mt-1">
                    Interact with the iframe → proof appears here
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Code snippet */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-muted-foreground">3. Integration Code</h3>
            <button
              onClick={() => copy(SNIPPET)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-mono text-[10px] font-bold border hover:bg-muted/50 transition-colors"
              style={{ borderColor: "hsl(var(--border))" }}
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              Copy snippet
            </button>
          </div>
          <pre className="rounded-2xl border p-5 font-mono text-[11px] leading-relaxed overflow-x-auto" style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--border))",
            color: "hsl(var(--foreground))",
          }}>
            {SNIPPET}
          </pre>
        </div>

        {/* Why */}
        <div className="grid md:grid-cols-3 gap-4">
          {[
            { title: "Zero Infra", desc: "No backend. No API key. No database. The proof is signed in the user's browser." },
            { title: "Free Forever", desc: "OpenOS is 100% free. Unlimited verifications. No tiers, no upgrades, no surprises." },
            { title: "Verifiable Offline", desc: "Each proof carries an EIP-712 signature. Validate it against the smartWallet address with no network call." },
          ].map((item) => (
            <div key={item.title} className="rounded-xl border p-4" style={{
              background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
            }}>
              <h4 className="font-mono text-xs font-bold mb-2" style={{ color: "hsl(var(--bloom-cyan))" }}>{item.title}</h4>
              <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </PageLayout>
  );
}

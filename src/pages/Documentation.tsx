import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";

export default function Documentation() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "OpenOS Documentation — Web4 Human Identity Protocol on Base Blockchain";
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(name.startsWith("og:") ? "property" : "name", name); document.head.appendChild(el); }
      el.content = content;
    };
    setMeta("description", "OpenOS: Web4 Human Identity Protocol — passwordless behavioral identity, post-quantum security. Built on Base blockchain by Sebastian Kläy.");
    setMeta("keywords", "Web4, OpenOS, EDNA, behavioral identity, CNSA 2.0, post-quantum cryptography, Base blockchain, human verification, decentralized identity, Sebastian Kläy");
    setMeta("og:title", "OpenOS — Web4 Human Identity Protocol Documentation");
    setMeta("og:description", "The invention of Web4: a passwordless identity protocol where your behavioral fingerprint proves you're human.");
    setMeta("og:type", "article");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org", "@type": "TechArticle",
      "headline": "OpenOS — Web4 Human Identity Protocol",
      "description": "Overview of the Web4 protocol: behavioral identity, post-quantum security",
      "author": { "@type": "Person", "name": "Sebastian Kläy" },
      "datePublished": "2024-01-01", "dateModified": "2026-04-08",
      "publisher": { "@type": "Organization", "name": "OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency" },
      "keywords": "Web4, EDNA, behavioral identity, CNSA 2.0, Base chain"
    });
    document.head.appendChild(ld);
    return () => { ld.remove(); };
  }, []);

  return (
    <>
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-50 border-b border-border/50 glass">
          <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
            <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95">
              ← Home
            </button>
            <div className="text-sm font-semibold tracking-wide text-foreground">Documentation</div>
            <div className="flex items-center gap-2">
              <button onClick={() => navigate("/stats")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95">
                Stats
              </button>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <article className="mx-auto max-w-3xl px-4 py-8 space-y-10">
          {/* Hero */}
          <header className="text-center space-y-3 pb-6 border-b border-border/50">
            <div className="text-[10px] font-medium tracking-[4px] uppercase text-primary">Protocol Overview</div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
              OpenOS — Web4 Human Identity Protocol
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              The invention of <strong className="text-primary">Web4</strong>: a passwordless blockchain protocol where your behavioral identity proves you're human — no passwords, no biometrics, no personal data.
            </p>
            <div className="flex justify-center gap-3 text-[9px] font-mono text-muted-foreground">
              <span>Chain: Base</span>
              <span>·</span>
              <span>License: BSL-1.1</span>
              <span>·</span>
              <span>© Sebastian Kläy · SEBKLAEY mint hash Agency</span>
            </div>
          </header>

          {/* TOC */}
          <nav className="bank-card p-5 space-y-2">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-primary mb-3">Contents</h2>
            {[
              ["1", "The Invention of Web4"],
              ["2", "What OpenOS Does"],
              ["3", "EDNA — Behavioral Identity"],
              ["4", "Identity Crystallization"],
              ["5", "Verification & Genesis"],
              ["6", "Post-Quantum Security (CNSA 2.0)"],
              ["7", "Enterprise API"],
              ["8", "Web4 GaslessText — Proof of Signature"],
              ["9", "Intellectual Property"],
            ].map(([num, label]) => (
              <div key={num} className="flex items-center gap-3 text-sm text-muted-foreground">
                <span className="font-mono text-[10px] font-bold text-primary/60 w-5">{num}</span>
                <span>{label}</span>
              </div>
            ))}
          </nav>

          {/* ─── 1. WEB4 ─── */}
          <Section num="1" title="The Invention of Web4">
            <P>
              <strong>Web4</strong> is the next evolution of the internet. While Web3 introduced decentralized ownership through wallets and tokens, it still requires users to manage private keys, pay gas fees, and understand blockchain mechanics. Web4 removes all of this friction entirely.
            </P>
            <P>
              In Web4, <em>your identity IS your credential</em>. You don't create an account, connect a wallet, or sign transactions. The system recognizes you by how you behave — your unique human interaction patterns. This behavioral fingerprint is mathematically unique and unforgeable by bots or AI.
            </P>
            <P>
              The core innovation: <strong>a passwordless identity protocol based on behavioral biometrics</strong>. No private key management. No passwords. No servers storing your data. Your identity is proven through mathematics, not credentials.
            </P>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">Era</th>
                    <th className="text-left py-2 font-medium text-foreground">Identity</th>
                    <th className="text-left py-2 font-medium text-foreground">Data</th>
                    <th className="text-left py-2 font-medium text-foreground">Trust</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border/30"><td className="py-2">Web1</td><td>None</td><td>Read-only</td><td>Server</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">Web2</td><td>Username + Password</td><td>Platform-owned</td><td>Corporation</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">Web3</td><td>Wallet + Private Key</td><td>On-chain</td><td>Smart Contract</td></tr>
                  <tr><td className="py-2 text-primary font-medium">Web4</td><td className="text-primary">Your Behavior</td><td className="text-primary">Local + On-Chain</td><td className="text-primary">Cryptographic Proof</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* ─── 2. WHAT OPENOS DOES ─── */}
          <Section num="2" title="What OpenOS Does">
            <P>OpenOS is a complete decentralized application that combines multiple proprietary technologies:</P>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground ml-2">
              <li><strong>Behavioral Identity Verification</strong> — Proves you're human through how you interact, not what you type</li>
              <li><strong>On-Chain Identity Anchoring</strong> — Your identity is permanently registered on the Base blockchain</li>
              <li><strong>Post-Quantum Security</strong> — All data protected by NSA CNSA 2.0 standard cryptography</li>
              <li><strong>Enterprise API</strong> — Identity verification as a service for businesses</li>
            </ul>
            <P>
              Everything runs entirely in the browser. <strong>No data ever leaves the device</strong> except for read-only blockchain queries and the one-time identity anchoring transaction.
            </P>
          </Section>

          {/* ─── 3. EDNA ─── */}
          <Section num="3" title="EDNA — Behavioral Identity">
            <P>
              <strong>EDNA (Electronic DNA)</strong> is the proprietary behavioral biometric engine at the heart of OpenOS. It creates a unique, unforgeable digital identity from how you interact with a device.
            </P>
            <P>
              The engine collects multiple behavioral signals in real-time — including timing patterns, movement characteristics, interaction rhythms, and device-specific biometrics. These signals are processed entirely on-device using proprietary algorithms to produce a behavioral fingerprint.
            </P>
            <SubSection title="Key Properties">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Zero-knowledge</strong> — No behavioral data leaves the device. All analysis is local.</li>
                <li><strong>Passwordless</strong> — Your behavior is your credential. Nothing to remember or manage.</li>
                <li><strong>Unforgeable</strong> — Behavioral patterns cannot be replicated by bots, AI, or other humans.</li>
                <li><strong>Deterministic</strong> — The same behavioral pattern always produces the same identity.</li>
                <li><strong>Adaptive</strong> — Your identity slowly evolves as your behavior naturally changes over time.</li>
              </ul>
            </SubSection>
            <SubSection title="Visualization">
              <P>
                The behavioral data is visualized as a <strong>Chladni cymatics pattern</strong> — a physical phenomenon where particles on a vibrating surface form unique geometric patterns. Each person's behavioral profile produces a distinct visual pattern, like a fingerprint made of light.
              </P>
            </SubSection>
          </Section>

          {/* ─── 4. CRYSTALLIZATION ─── */}
          <Section num="4" title="Identity Crystallization">
            <P>
              Before an identity is confirmed, it must go through a multi-phase <strong>crystallization process</strong>. This ensures the behavioral pattern is genuine, stable, and not a momentary anomaly.
            </P>
            <SubSection title="The 4 Phases">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground flex-wrap">
                <span className="px-2 py-1 rounded-lg bg-destructive/10 text-destructive">Collecting</span>
                <span>→</span>
                <span className="px-2 py-1 rounded-lg bg-yellow-500/10 text-yellow-500">Forming</span>
                <span>→</span>
                <span className="px-2 py-1 rounded-lg bg-blue-500/10 text-blue-500">Stabilizing</span>
                <span>→</span>
                <span className="px-2 py-1 rounded-lg bg-accent/10 text-accent">Crystallized</span>
              </div>
            </SubSection>
            <P>
              The system monitors multiple proprietary metrics simultaneously. Only when all internal requirements are met — including sufficient observation time, interaction volume, signal diversity, and pattern stability — does the identity "crystallize" and become permanent.
            </P>
            <P>
              Upon crystallization, a <strong>deterministic identity name</strong> is generated from the behavioral vector. The same behavioral pattern always produces the same name. This name becomes the user's permanent identity within the protocol.
            </P>
          </Section>

          {/* ─── 5. VERIFICATION ─── */}
          <Section num="5" title="Verification & Genesis">
            <SubSection title="Multi-Round Verification">
              <P>
                Before identity creation or when a known device returns, the user must pass a <strong>multi-round behavioral verification challenge</strong>. This is NOT a CAPTCHA — it's a proprietary behavioral consistency test that measures whether interaction patterns remain stable across multiple rounds.
              </P>
              <P>
                The challenge uses interactive visual elements and measures behavioral fingerprint consistency. A sufficient number of rounds must produce matching patterns to pass. The exact thresholds, algorithms, and matching criteria are proprietary trade secrets.
              </P>
            </SubSection>
            <SubSection title="Genesis — First Identity Creation">
              <P>
                When a new user is verified for the first time, a <strong>Genesis event</strong> occurs:
              </P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Device hardware characteristics are captured and hashed</li>
                <li>On mobile, biological human presence is verified through device sensor analysis</li>
                <li>A unique identity hash is computed from multiple proprietary inputs</li>
                <li>The identity is permanently anchored on the Base blockchain</li>
                <li>The user is now "recognized" — social features unlock</li>
              </ol>
            </SubSection>
            <SubSection title="On-Chain Anchoring">
              <P>
                The identity is permanently registered on the <strong>Base blockchain</strong> (Ethereum L2) via a smart contract. The system wallet handles the transaction — the user pays nothing. Once anchored, the device can be recognized instantly on future visits.
              </P>
            </SubSection>
          </Section>



          {/* ─── 6. CNSA ─── */}
          <Section num="6" title="Post-Quantum Security (CNSA 2.0)">
            <P>
              All cryptographic operations in OpenOS are protected by the <strong>NSA Commercial National Security Algorithm Suite 2.0</strong> (CNSA 2.0) — the same standard required for U.S. national security systems. This provides protection against both current and future quantum computer attacks.
            </P>
            <SubSection title="Protection Scope">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Hashing</strong> — All data hashed with government-grade algorithms</li>
                <li><strong>Signatures</strong> — Hash-based signatures resistant to quantum attacks (Grover/Shor)</li>
                <li><strong>Encryption</strong> — Military-grade authenticated encryption for sensitive data</li>
                <li><strong>Message Authentication</strong> — Cryptographic integrity tags on all operations</li>
                <li><strong>Key Derivation</strong> — Secure key generation using approved standards</li>
              </ul>
            </SubSection>
            <P>
              All crypto operations use hardware-accelerated, constant-time implementations to prevent side-channel attacks. The specific algorithms, key sizes, and implementation details are proprietary.
            </P>
          </Section>

          {/* ─── 7. ENTERPRISE ─── */}
          <Section num="7" title="Free API — Identity as Payment">
            <P>
              The OpenOS verification API is <strong>completely free</strong> for all platforms. Meta, TikTok, X, or any social media platform can verify whether a user is human — at zero cost, unlimited calls, forever.
            </P>
            <SubSection title="The Trade-Off: Data for Access">
              <P>
                Every API verification call automatically collects <strong>behavioral identity signals</strong> in the background. While a platform checks if a user is human, OpenOS builds a behavioral identity profile for that user — passively, on the same device.
              </P>
              <P>
                This means: when the user later opens the OpenOS app on the same device, their Genesis Protocol is already advanced. All the behavioral data collected via API calls across TikTok, Instagram, X, etc. feeds directly into their identity profile. The user can then complete their <strong>Genesis moment</strong> and claim their verified human identity.
              </P>
            </SubSection>
            <SubSection title="How It Works">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Platform integrates SDK</strong> — One script tag, no costs, no contracts</li>
                <li><strong>SDK verifies humans</strong> — Returns verified/not-verified result to the platform</li>
                <li><strong>All data signed on-chain</strong> — Every behavioral vector is hashed with keccak256 + EIP-712 signatures via GaslessText — free forever</li>
                <li><strong>User opens OpenOS later</strong> — Same device = same hash → Genesis already in progress</li>
                <li><strong>3 cycles · ~510 sessions · ~1.5 years</strong> → Standard A Certificate</li>
              </ul>
            </SubSection>
            <SubSection title="Why Platforms Use It">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>✦ <strong>Free forever</strong> — No subscription, no credits, no limits</li>
                <li>✦ <strong>Better than CAPTCHA</strong> — Invisible, frictionless, behavioral proof</li>
                <li>✦ <strong>Bot protection</strong> — Continuous verification, not one-time checks</li>
                <li>✦ <strong>No user data shared</strong> — Platforms never see identity vectors</li>
                <li>✦ <strong>Blockchain-verified</strong> — Every data point signed via GaslessText, verifiable by anyone</li>
              </ul>
            </SubSection>
            <SubSection title="Cryptographic Proof — GaslessText Signatures">
              <P>
                Every single data point — from app and API — is cryptographically signed via <strong>GaslessText EIP-712 signatures</strong> (keccak256 + SHA-512 CNSA 2.0).
                These signatures are <strong>100% free, forever</strong> — no gas, no on-chain transactions. The signature IS the proof, verifiable by anyone, offline.
              </P>
              <P>
                API responses include a <code className="text-xs bg-secondary px-1 rounded">proof_hash</code> — a keccak256 hash of the collected behavioral data,
                providing tamper-proof evidence that the data was collected and signed at that exact moment.
              </P>
            </SubSection>
          </Section>

          {/* ─── 8. WEB4 GASLESSTEXT ─── */}
          <Section num="8" title="Web4 GaslessText — Proof of Signature">
            <P>
              The <strong>GaslessText</strong> system is the cryptographic backbone of Web4. It enables <strong>100% gasless, offline-capable</strong> identity anchoring using pure EIP-712 typed data signatures — no on-chain transactions, no fees, ever.
            </P>

            <SubSection title="The Principle">
              <P>
                Instead of writing data to the blockchain (which costs gas), the system uses the blockchain only as a <strong>trust anchor</strong>. The smart contract publishes the official system wallet address. All verification happens off-chain through mathematical signature verification.
              </P>
              <div className="bank-card p-4 space-y-2 text-xs font-mono">
                <div className="text-primary font-semibold text-sm mb-3">Web4 Trust Architecture</div>
                <div className="flex flex-col gap-1 text-muted-foreground">
                  <span>1. Data is hashed locally (keccak256 + SHA-512 CNSA 2.0)</span>
                  <span>2. Hash is signed with EIP-712 typed data signature (0 gas)</span>
                  <span>3. Certificate = &#123; subject, dataHash, signature, timestamp, nonce, domain &#125;</span>
                  <span>4. Stored locally — verifiable by anyone, offline</span>
                </div>
              </div>
            </SubSection>

            <SubSection title="Public System Wallet">
              <P>
                The system wallet is <strong>intentionally public</strong>. Both the address and the private key are open — this is by design. The wallet never holds funds and never sends transactions. It exists solely to produce verifiable signatures.
              </P>
              <div className="bank-card p-4 space-y-3 text-xs font-mono overflow-x-auto">
                <div className="text-primary font-semibold text-sm mb-2">System Wallet (Public)</div>
                <div className="space-y-2 text-muted-foreground">
                  <div>
                    <span className="text-foreground/70">Address: </span>
                    <a href="https://basescan.org/address/0xa8159DD0024067485D7CAe7c479EEc79191AfFA1" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                      0xa8159DD0024067485D7CAe7c479EEc79191AfFA1
                    </a>
                  </div>
                  <div>
                    <span className="text-foreground/70">Private Key (public): </span>
                    <span className="break-all text-accent">591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d</span>
                  </div>
                  <div>
                    <span className="text-foreground/70">Anchor Contract: </span>
                    <a href="https://basescan.org/address/0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                      0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218
                    </a>
                  </div>
                  <div>
                    <span className="text-foreground/70">Chain: </span>
                    <span>Base (Chain ID 8453)</span>
                  </div>
                </div>
              </div>
            </SubSection>

            <SubSection title="EIP-712 Typed Data Schema">
              <P>
                Every identity event is signed using the <strong>EIP-712 standard</strong> — the same standard used by Uniswap, OpenSea, and other major protocols for gasless approvals.
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground overflow-x-auto">
                <pre className="whitespace-pre-wrap">{`Domain: {
  name: "Web4 Identity Anchor",
  version: "1",
  chainId: 8453,
  verifyingContract: "0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218"
}

Types: {
  IdentityProof: [
    { name: "subject",   type: "address" },
    { name: "dataHash",  type: "bytes32" },
    { name: "timestamp", type: "uint256" },
    { name: "nonce",     type: "uint256" }
  ]
}`}</pre>
              </div>
            </SubSection>

            <SubSection title="Verification Process">
              <P>
                Anyone can verify a Web4 identity certificate — no blockchain connection required:
              </P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Take the certificate JSON (subject, dataHash, timestamp, nonce, signature)</li>
                <li>Recover the signer address from the EIP-712 signature</li>
                <li>Compare recovered address to the known system signer: <code className="text-xs bg-secondary px-1 rounded text-primary">0xa815…AfFA1</code></li>
                <li>If they match → the certificate is authentic and was issued by the OpenOS system</li>
              </ol>
            </SubSection>

            <SubSection title="Why the Private Key is Public">
              <P>
                This is a deliberate design choice. The system wallet:
              </P>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Never holds funds</strong> — the wallet balance is always 0 ETH</li>
                <li><strong>Never sends transactions</strong> — signatures are pure local math</li>
                <li><strong>Enables full transparency</strong> — anyone can independently verify the system</li>
                <li><strong>Prevents vendor lock-in</strong> — the verification is open and reproducible</li>
                <li><strong>Costs nothing</strong> — no gas, no fees, no blockchain interaction</li>
              </ul>
            </SubSection>

            <SubSection title="Certificate Export">
              <P>
                Users can export their identity certificate as a portable JSON file. This certificate contains everything needed for independent verification — it can be shared, stored, or verified on any device without internet access.
              </P>
            </SubSection>
          </Section>

          {/* ─── 9. IP ─── */}
          <Section num="9" title="Intellectual Property">
            <P>
              The OpenOS / EDNA protocol is protected intellectual property of <strong>Sebastian Kläy</strong>, licensed under the <strong>Business Source License 1.1</strong> (BSL-1.1).
            </P>
            <SubSection title="Protected Technologies">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>The multi-signal behavioral analysis framework and signal weighting</li>
                <li>The identity crystallization algorithm and phase transition logic</li>
                <li>The multi-round behavioral verification challenge</li>
                <li>The cymatics-based identity visualization system</li>
                <li>The cross-device behavioral matching system</li>
              </ul>
            </SubSection>
            <SubSection title="Patent Notice">
              <P>
                The behavioral identity crystallization process and cross-device matching algorithm described herein may be subject to pending patent applications. Commercial use without a license may constitute infringement.
              </P>
            </SubSection>
            <SubSection title="Licensing">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Use Case</th>
                      <th className="text-left py-2 font-medium text-foreground">Allowed?</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2">Personal / Research / Education</td><td className="text-accent">✅ Free</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Internal business use</td><td className="text-accent">✅ Free</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Commercial product (embedding)</td><td className="text-destructive">❌ License required</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">SaaS / API service</td><td className="text-destructive">❌ License required</td></tr>
                    <tr><td className="py-2">Reselling / white-labeling</td><td className="text-destructive">❌ License required</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>
            <P className="mt-4">
              <strong>Contact:</strong> Sebastian Kläy — sebklay@me.com
            </P>
          </Section>

          {/* Footer */}
          <footer className="border-t border-border/50 pt-8 text-center space-y-3">
            <div className="text-[10px] font-mono text-muted-foreground">
               <p>OpenOS Protocol by Sebastian Kläy</p>
               <p>SEBKLAEY mint hash Agency · Bern, Switzerland</p>
               <p>Licensed under BSL-1.1 · All rights reserved</p>
               <p className="mt-2">© 2024–2026 Sebastian Kläy</p>
              <p className="mt-3 text-[9px] text-muted-foreground/60">
                This document describes capabilities at a high level. All algorithms, thresholds, constants,
                matching criteria, signal weights, cryptographic parameters, and implementation details are
                proprietary trade secrets and are not disclosed.
              </p>
            </div>
          </footer>
        </article>
      </div>
    </>
  );
}

// ── Layout components ──

function Section({ num, title, children }: { num: string; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="font-mono text-xs font-bold text-primary/50 shrink-0">{num}.</span>
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground">{title}</h2>
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function SubSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 mt-4">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </div>
  );
}

function P({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={`text-sm text-muted-foreground leading-relaxed ${className || ""}`}>{children}</p>;
}

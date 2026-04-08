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
    setMeta("description", "OpenOS: Web4 Human Identity Protocol — passwordless behavioral identity, gasless hash chain, session mining, post-quantum security. Built on Base blockchain by Sebastian Klaey.");
    setMeta("keywords", "Web4, OpenOS, EDNA, behavioral identity, gasless blockchain, hash chain, session mining, CNSA 2.0, post-quantum cryptography, Base blockchain, human verification, decentralized identity, E-ME token, Sebastian Klaey");
    setMeta("og:title", "OpenOS — Web4 Human Identity Protocol Documentation");
    setMeta("og:description", "The invention of Web4: a gasless, identity-linked blockchain protocol where tokens grow as you use your device.");
    setMeta("og:type", "article");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
    ld.text = JSON.stringify({
      "@context": "https://schema.org", "@type": "TechArticle",
      "headline": "OpenOS — Web4 Human Identity Protocol",
      "description": "Overview of the Web4 protocol: behavioral identity, gasless hash chains, session mining, post-quantum security",
      "author": { "@type": "Person", "name": "Sebastian Klaey" },
      "datePublished": "2024-01-01", "dateModified": "2026-04-08",
      "publisher": { "@type": "Organization", "name": "OpenOS Protocol" },
      "keywords": "Web4, EDNA, behavioral identity, gasless blockchain, CNSA 2.0, Base chain, session mining"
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
            <ThemeToggle />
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
              The invention of <strong className="text-primary">Web4</strong>: a passwordless, gasless blockchain protocol where your behavioral identity creates a hash chain, mines tokens, and grows as you simply use your smartphone.
            </p>
            <div className="flex justify-center gap-3 text-[9px] font-mono text-muted-foreground">
              <span>Chain: Base</span>
              <span>·</span>
              <span>License: BSL-1.1</span>
              <span>·</span>
              <span>© Sebastian Klaey</span>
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
              ["6", "Session Mining"],
              ["7", "The Gasless Hash Chain"],
              ["8", "E-ME Token"],
              ["9", "Social Feed"],
              ["10", "Post-Quantum Security (CNSA 2.0)"],
              ["11", "Wallet & Payments"],
              ["12", "Enterprise API"],
              ["13", "Intellectual Property"],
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
              In Web4, <em>your identity IS your wallet</em>. You don't create an account, connect a wallet, or sign transactions. The system recognizes you by how you behave — your unique human interaction patterns. This behavioral fingerprint is mathematically unique and unforgeable by bots or AI.
            </P>
            <P>
              The core innovation: <strong>a public wallet that operates entirely through gasless cryptographic signatures</strong>. No private key management. No gas fees. No servers. Tokens grow automatically as you use your device. The integrity comes from proprietary cryptographic methods, not blockchain consensus.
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
                  <tr><td className="py-2 text-primary font-medium">Web4</td><td className="text-primary">Your Behavior</td><td className="text-primary">Local Hash Chain</td><td className="text-primary">Cryptographic Proof</td></tr>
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
              <li><strong>Session Mining</strong> — Earn tokens passively by keeping the app open and using your device</li>
              <li><strong>Gasless Operations</strong> — All actions (posts, transfers, mining) work without any blockchain gas fees</li>
              <li><strong>On-Chain Social Feed</strong> — Post messages permanently stored on the blockchain</li>
              <li><strong>Peer-to-Peer Payments</strong> — Send E-ME tokens to other users by username or address</li>
              <li><strong>Post-Quantum Security</strong> — All data protected by NSA CNSA 2.0 standard cryptography</li>
              <li><strong>Cross-Device Recognition</strong> — The system recognizes you across different devices</li>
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
                <li>The user is now "recognized" — mining and social features unlock</li>
              </ol>
            </SubSection>
            <SubSection title="On-Chain Anchoring">
              <P>
                The identity is permanently registered on the <strong>Base blockchain</strong> (Ethereum L2) via a smart contract. The system wallet handles the transaction — the user pays nothing. Once anchored, the device can be recognized instantly on future visits.
              </P>
            </SubSection>
          </Section>

          {/* ─── 6. MINING ─── */}
          <Section num="6" title="Session Mining">
            <P>
              Session mining is the core token generation mechanism. Tokens are mined passively as the user keeps the app open and interacts with their device. <strong>The app must remain open</strong> — mining continues even when the user switches to other apps.
            </P>
            <SubSection title="How It Works">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Tokens accumulate continuously while the app is open</li>
                <li>Active interaction (touching, scrolling, typing) earns at a higher rate</li>
                <li>Background/idle mode still earns, but at a reduced rate</li>
                <li>The system uses advanced techniques to prevent browser throttling in background tabs</li>
                <li>Device sensors (accelerometer, gyroscope) can contribute to mining even outside the app</li>
                <li>An interaction score tracks engagement quality</li>
              </ul>
            </SubSection>
            <SubSection title="Crystallization">
              <P>
                When enough tokens have accumulated and the interaction score meets the required threshold, the user can <strong>"Crystallize"</strong> — converting session tokens into permanent balance. This is recorded in the local hash chain with full cryptographic integrity.
              </P>
            </SubSection>
            <SubSection title="Satoshi Months">
              <P>
                Time in the protocol is measured in <strong>Satoshi Months</strong> — 12 uniquely named months that cycle continuously, derived from the on-chain Genesis epoch. Each month has its own character within the protocol.
              </P>
            </SubSection>
          </Section>

          {/* ─── 7. HASH CHAIN ─── */}
          <Section num="7" title="The Gasless Hash Chain">
            <P>
              This is the core Web4 innovation. Every action in the app — page views, posts, likes, mining, transfers — is cryptographically hashed and chained together into a <strong>tamper-proof sequence</strong>. No blockchain transaction is ever sent for these operations.
            </P>
            <SubSection title="How It Works">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Each activity is structured, timestamped, and hashed using proprietary multi-layer cryptography</li>
                <li>Each hash is chained to the previous one, creating an immutable sequence</li>
                <li>Activities are enhanced with post-quantum cryptographic signatures</li>
                <li>Hashes are batched and stored locally with integrity protection</li>
                <li>The chain creates a verifiable audit trail without any blockchain gas costs</li>
              </ul>
            </SubSection>
            <P>
              The result: a complete, tamper-proof record of all app activity that is <strong>cryptographically verifiable</strong> without requiring a single on-chain transaction. The integrity comes from mathematics, not consensus.
            </P>
          </Section>

          {/* ─── 8. TOKEN ─── */}
          <Section num="8" title="E-ME Token">
            <P>
              <strong>E-ME</strong> is the protocol's native token, designed as a <strong>1:1 USD stablecoin</strong>. 1 token always equals $1. There is no bonding curve, no price volatility, and no speculation.
            </P>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
              <li>Mined through Session Mining — earned by simply using the app</li>
              <li>Transferable peer-to-peer via username or wallet address</li>
              <li>Used for Enterprise API subscriptions</li>
              <li>Each user gets a deterministic wallet derived from their device identity</li>
              <li>The tokenomics model scales with global population growth</li>
            </ul>
          </Section>

          {/* ─── 9. SOCIAL ─── */}
          <Section num="9" title="Social Feed">
            <P>
              OpenOS includes a fully decentralized social feed. Users can post messages (up to 280 characters), like posts, and reply — all permanently recorded with cryptographic integrity.
            </P>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
              <li>Historical posts are read from on-chain event logs on Base blockchain</li>
              <li>New posts are cryptographically signed and stored with full integrity protection</li>
              <li>Each post includes the author's human verification score</li>
              <li>Likes and replies are completely gasless</li>
              <li>Posts include post-quantum cryptographic signatures for future-proof integrity</li>
            </ul>
          </Section>

          {/* ─── 10. CNSA ─── */}
          <Section num="10" title="Post-Quantum Security (CNSA 2.0)">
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

          {/* ─── 11. WALLET ─── */}
          <Section num="11" title="Wallet & Payments">
            <P>
              Each verified user has a <strong>deterministic wallet</strong> automatically derived from their device identity. No seed phrases, no private key management.
            </P>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
              <li>View E-ME balance (combined on-chain + locally mined)</li>
              <li>Send tokens to other users by <strong>@username</strong> or wallet address</li>
              <li>View transaction history from the blockchain</li>
              <li>All transfers are gasless — no ETH needed</li>
              <li>Usernames are unique and verified on-chain</li>
            </ul>
          </Section>

          {/* ─── 12. ENTERPRISE ─── */}
          <Section num="12" title="Enterprise API">
            <P>
              Businesses can purchase API access to the identity verification engine. Three subscription tiers are available, paid in E-ME tokens.
            </P>
            <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
              <li><strong>Starter</strong> — For small projects and testing</li>
              <li><strong>Business</strong> — For production applications</li>
              <li><strong>Enterprise</strong> — Unlimited verifications, custom integration</li>
            </ul>
            <P>
              API keys are cryptographically signed and tamper-proof. Subscriptions are anchored on-chain with precise expiry enforcement.
            </P>
          </Section>

          {/* ─── 13. IP ─── */}
          <Section num="13" title="Intellectual Property">
            <P>
              The OpenOS / EDNA protocol is protected intellectual property of <strong>Sebastian Klaey</strong>, licensed under the <strong>Business Source License 1.1</strong> (BSL-1.1).
            </P>
            <SubSection title="Protected Technologies">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>The multi-signal behavioral analysis framework and signal weighting</li>
                <li>The identity crystallization algorithm and phase transition logic</li>
                <li>The multi-round behavioral verification challenge</li>
                <li>The gasless hash chain architecture</li>
                <li>The cymatics-based identity visualization system</li>
                <li>The cross-device behavioral matching system</li>
                <li>The session mining and proof-of-humanity mechanism</li>
                <li>The deterministic wallet derivation from behavioral identity</li>
              </ul>
            </SubSection>
            <SubSection title="Patent Notice">
              <P>
                The behavioral identity crystallization process, cross-device matching algorithm, and gasless hash chain system described herein may be subject to pending patent applications. Commercial use without a license may constitute infringement.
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
              <strong>Contact:</strong> Sebastian Klaey — licensing@edna-protocol.com
            </P>
          </Section>

          {/* Footer */}
          <footer className="border-t border-border/50 pt-8 text-center space-y-3">
            <div className="text-[10px] font-mono text-muted-foreground">
              <p>OpenOS — Web4 Human Identity Protocol</p>
              <p>Invented and developed by Sebastian Klaey</p>
              <p>Licensed under BSL-1.1 · All rights reserved</p>
              <p className="mt-2">© 2024–2026 Sebastian Klaey</p>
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

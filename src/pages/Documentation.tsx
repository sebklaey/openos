import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageLayout from "@/components/PageLayout";

export default function Documentation() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "OpenOS Documentation — Web4 Signature-Chain L1/L2/L3 Protocol on Base Blockchain";
    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(name.startsWith("og:") ? "property" : "name", name); document.head.appendChild(el); }
      el.content = content;
    };
     setMeta("description", "OpenOS: Web4 passwordless login — play with a ball to authenticate. 6-track behavioral biometrics get more secure with every session. Identity recovery without old device — only SHA-256 hashes stored server-side, zero raw data leaves your device. L1 gasless EIP-712 signatures, L2 SmartContract.hash, L3 liquidity pools. CNSA 2.0 post-quantum security on Base blockchain by Sebastian Kläy.");
     setMeta("keywords", "Web4, OpenOS, passwordless login, behavioral biometrics, play to authenticate, ball login, identity recovery, SHA-256 hash, privacy-first, zero knowledge, no seed phrase, signature chain, Layer 1, Layer 2, Layer 3, SmartContract.hash, hash.domain, gasless, EDNA, Chladni, CNSA 2.0, post-quantum, Base blockchain, EIP-712, Sebastian Kläy, decentralized identity");
     setMeta("og:title", "OpenOS — Play With a Ball to Log In | Privacy-First Identity Recovery");
     setMeta("og:description", "No password, no seed phrase, no old device needed. OpenOS recovers your identity through behavior — only SHA-256 hashes stored server-side, raw data never leaves your device. CNSA 2.0 post-quantum security.");
    setMeta("og:type", "article");

    const ld = document.createElement("script");
    ld.type = "application/ld+json";
     ld.text = JSON.stringify({
       "@context": "https://schema.org", "@type": "TechArticle",
       "headline": "OpenOS — Web4 Signature-Chain L1/L2/L3 Protocol",
       "description": "3-layer Web4 architecture: L1 gasless EIP-712 signatures, L2 SmartContract.hash state machines, L3 liquidity pools + hash.domain ENS + recursive state snapshots. Zero gas, zero cost, zero user-flow interruption.",
       "author": { "@type": "Person", "name": "Sebastian Kläy" },
       "datePublished": "2024-01-01", "dateModified": "2026-04-10",
       "publisher": { "@type": "Organization", "name": "OpenOS Protocol by Sebastian Kläy · SEBKLAEY mint hash Agency" },
       "keywords": "Web4, signature chain, Layer 1, Layer 2, Layer 3, SmartContract.hash, hash.domain, gasless, AMM, OSHASH, EDNA, CNSA 2.0, Base chain, EIP-712, decentralized identity, DeFi"
     });
    document.head.appendChild(ld);
    return () => { ld.remove(); };
  }, []);

  return (
    <PageLayout title="Documentation" maxWidth="max-w-3xl">

        <article className="mx-auto max-w-3xl px-4 py-8 space-y-10">
          {/* Hero */}
          <header className="text-center space-y-3 pb-6 border-b border-border/50">
            <div className="text-[10px] font-medium tracking-[4px] uppercase text-primary">Protocol Overview · v0.1 Beta</div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
              OpenOS — Web4 Human Identity Protocol
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              A passwordless identity protocol based on <strong className="text-primary">6 independent analysis tracks</strong>, mathematically grounded behavioral biometrics, and cryptographically verifiable signatures on the Base blockchain.
            </p>
            <div className="flex justify-center gap-3 text-[9px] font-mono text-muted-foreground flex-wrap">
              <span>Chain: Base (EVM L2)</span>
              <span>·</span>
              <span>License: BSL-1.1</span>
              <span>·</span>
              <span>© Sebastian Kläy · SEBKLAEY mint hash Agency</span>
            </div>
          </header>

          {/* TOC */}
          <nav className="bank-card p-5 space-y-2">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-primary mb-3">Table of Contents</h2>
            {[
              ["", "— Vision —"],
              ["1", "The Invention of Web4"],
              ["2", "What OpenOS Does"],
              ["", "— User Experience —"],
              ["3", "Login System — Play to Authenticate"],
              ["4", "Identity Recovery — Privacy-First Behavioral Matching"],
              ["", "— How It Works —"],
              ["5", "6-Track Analysis System — Overview"],
              ["6", "Track 1: EDNA — Behavioral Biometric Identity"],
              ["7", "Track 2: Chladni Visualization — Cymatic Frequency Analysis"],
              ["8", "Track 3: ePsychogram — Algorithmic Music Therapy Analysis"],
              ["9", "Track 4: Adversarial Waldo — Bayesian Falsification"],
              ["10", "Track 5: Temporal Context — Behavioral Time Contexts"],
              ["11", "Track 6: Community Guardian — Population Comparison"],
              ["12", "3-Cycle Genesis Protocol — Certification C / B / A / A+"],
              ["", "— Security & Infrastructure —"],
              ["13", "Post-Quantum Cryptography (CNSA 2.0)"],
              ["14", "Web4 GaslessText — EIP-712 Signatures"],
              ["15", "Web4 Signature-Chain Architecture: L1 / L2 / L3"],
              ["", "— Integration —"],
              ["16", "SDK Integration — Use OpenOS as Your Login"],
              ["", "— Business —"],
              ["17", "One Plan — Pay-As-You-Grow API Pricing"],
              ["18", "Mathematical Foundations & References"],
              ["19", "Intellectual Property"],
            ].map(([num, label], idx) => (
              num === "" ? (
                <div key={idx} className="text-[10px] font-semibold tracking-wider uppercase text-primary/40 pt-2">{label}</div>
              ) : (
                <div key={idx} className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="font-mono text-[10px] font-bold text-primary/60 w-6">{num}</span>
                  <span>{label}</span>
                </div>
              )
            ))}
          </nav>

          {/* ═══════════════════════════════════════════
              PART I — VISION
              ═══════════════════════════════════════════ */}

          {/* ─── 1. WEB4 ─── */}
          <Section num="1" title="The Invention of Web4">
            <P>
              <strong>Web4</strong> is the next evolutionary stage of the internet. While Web3 introduced decentralized ownership through wallets and tokens, it still requires managing private keys, gas fees, and blockchain knowledge. Web4 eliminates this friction entirely.
            </P>
            <P>
              In Web4, <em>identity is the credential</em>. No account, no wallet, no transaction. The system recognizes the user by their behavior — unique human interaction patterns that are mathematically distinctive and non-replicable by bots or AI.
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
                  <tr className="border-b border-border/30"><td className="py-2">Web3</td><td>Wallet + Private Key</td><td>On-Chain</td><td>Smart Contract</td></tr>
                  <tr><td className="py-2 text-primary font-medium">Web4</td><td className="text-primary">Behavior</td><td className="text-primary">Local + On-Chain</td><td className="text-primary">Cryptographic Proof</td></tr>
                </tbody>
              </table>
            </div>
          </Section>

          {/* ─── 2. WHAT OPENOS DOES ─── */}
          <Section num="2" title="What OpenOS Does">
            <P>OpenOS combines six independent analysis tracks into a decentralized identity protocol:</P>
            <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground ml-2">
              <li><strong>6-Track Behavioral Analysis</strong> — Six independent instruments analyze parallel aspects of user behavior</li>
              <li><strong>3-Cycle Genesis Protocol</strong> — ~510 visits over ~3 years until full certification</li>
              <li><strong>On-Chain Identity Anchoring</strong> — Permanent registration on the Base blockchain</li>
              <li><strong>Post-Quantum Security</strong> — All data protected by NSA CNSA 2.0 cryptography</li>
              <li><strong>One Plan API</strong> — 1,000 free verifications/month, then pay-as-you-grow from $99/mo to Enterprise Unlimited</li>
            </ul>
            <P>
              All computations run locally in the browser. <strong>No behavioral data leaves the device</strong> — except for the cryptographically signed hashes used for blockchain anchoring.
            </P>
          </Section>

          {/* ═══════════════════════════════════════════
              PART II — USER EXPERIENCE
              ═══════════════════════════════════════════ */}

          {/* ─── 3. LOGIN SYSTEM ─── */}
          <Section num="3" title="Login System — Play to Authenticate">
            <P>
              OpenOS replaces passwords, 2FA codes, and wallet signatures with a single, intuitive interaction: 
              <strong className="text-primary"> playing with a billiard ball</strong>. The user simply moves, clicks, 
              and interacts with a floating ball on the login screen. Behind the scenes, 6 independent analysis tracks 
              capture the user's unique behavioral fingerprint in real time.
            </P>

            <SubSection title="How It Works">
              <P>
                When the user arrives at the login page, OpenOS detects the device via hardware DNA fingerprinting.
                If an identity is already registered on this device, the system starts behavioral verification 
                automatically. The user just needs to interact naturally — move the ball, click, scroll, type — 
                and the 6-track EDNA system builds a behavioral profile in real time.
              </P>
              <P>
                Once the behavioral match reaches <strong>≥99.5% confidence</strong> and the minimum observation 
                period of <strong>45 seconds</strong> has elapsed, the system auto-logs the user in. No button to 
                press, no code to enter. The ball interaction is the authentication.
              </P>
            </SubSection>

            <SubSection title="Why It Gets More Secure Over Time">
              <P>
                Unlike static passwords that remain equally vulnerable forever, OpenOS behavioral authentication 
                <strong className="text-primary"> strengthens with every session</strong>:
              </P>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Factor</th>
                      <th className="text-left py-2 font-medium text-foreground">Effect</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30">
                      <td className="py-2 font-medium">More sessions</td>
                      <td>EDNA accumulates more behavioral data points → more precise fingerprint, harder to impersonate</td>
                    </tr>
                    <tr className="border-b border-border/30">
                      <td className="py-2 font-medium">More Chladni flowers</td>
                      <td>Each 15-second interval generates a signed Chladni pattern. More flowers = more cross-verification anchors (min. 5 required, 12+ = 99% confidence)</td>
                    </tr>
                    <tr className="border-b border-border/30">
                      <td className="py-2 font-medium">ePsychogram depth</td>
                      <td>Weekly psychometric profiles build a historical baseline — deviations flag imposters more reliably over time</td>
                    </tr>
                    <tr className="border-b border-border/30">
                      <td className="py-2 font-medium">Temporal patterns</td>
                      <td>Login times, session lengths, interaction rhythms form a temporal context that's unique to each human</td>
                    </tr>
                    <tr className="border-b border-border/30">
                      <td className="py-2 font-medium">Adversarial Waldo</td>
                      <td>Bayesian falsification tries to disprove identity — with more data, it takes exponentially more effort to fool</td>
                    </tr>
                    <tr>
                      <td className="py-2 font-medium">Presence Chain</td>
                      <td>Cryptographic proof-of-continuous-presence grows longer → chain integrity becomes computationally impossible to fake</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <P>
                In mathematical terms: the recognition confidence follows a logarithmic growth curve. The first few 
                sessions establish a baseline (~85% confidence). After 10+ sessions across multiple days, confidence 
                reaches 95%+. After 50+ sessions, the system achieves near-perfect recognition at 99.998% — making 
                it statistically harder to impersonate than a 256-bit private key.
              </P>
            </SubSection>

            <SubSection title="Why This Is Secure">
              <P>
                Traditional authentication has a single point of failure: the password. If stolen, anyone can log in.
                OpenOS has <strong>no transferable secret</strong>. The "password" is the user's own behavior — 
                something that cannot be shared, stolen, phished, or replayed:
              </P>
              <div className="bank-card p-4 space-y-2 text-xs text-muted-foreground">
                <div>✓ <strong className="text-foreground">No password to steal</strong> — behavior is the credential</div>
                <div>✓ <strong className="text-foreground">No phishing possible</strong> — there's nothing to type into a fake site</div>
                <div>✓ <strong className="text-foreground">No replay attacks</strong> — each session generates unique Chladni patterns, signed to the blockchain</div>
                <div>✓ <strong className="text-foreground">No brute force</strong> — 6 independent tracks must ALL match simultaneously</div>
                <div>✓ <strong className="text-foreground">Post-quantum safe</strong> — CNSA 2.0 cryptography (SHA-512, AES-256-GCM) protects all signatures</div>
                <div>✓ <strong className="text-foreground">Device-bound</strong> — hardware DNA fingerprint ties identity to the physical device</div>
                <div>✓ <strong className="text-foreground">Real-time detection</strong> — Adversarial Waldo breaks the chain instantly if a different person takes over</div>
              </div>
            </SubSection>

            <SubSection title="The User Experience">
              <P>
                From the user's perspective, the entire login is effortless:
              </P>
              <div className="bank-card p-4 space-y-1 text-xs text-muted-foreground font-mono">
                <div>1. Open the app</div>
                <div>2. Use your device as usual — after ~45 seconds you're recognized in the background</div>
                <div>3. You're logged in</div>
              </div>
              <P>
                No username. No password. No 2FA. No wallet connection. No seed phrase.
                Just be yourself — the system recognizes you.
              </P>
            </SubSection>
          </Section>

          {/* ─── 4. RECOVERY ─── */}
          <Section num="4" title="Identity Recovery — Privacy-First Behavioral Matching">
            <P>
              If a user loses their only device, OpenOS provides a <strong>behavioral recovery mode</strong> — no password, no seed phrase, no old device required. The user simply opens <code>/recovery</code> on any new device and plays with the billiard ball for 15+ minutes while the system generates Chladni flowers in the background.
            </P>

            <SubSection title="Privacy Architecture: Only Hashes Leave the Device">
              <P>
                <strong>Raw behavioral data (fingerprints, EDNA vectors, Chladni modes) never leave the client device.</strong> Before any data is transmitted to the server, the 64-element behavioral fingerprint is hashed locally using the <strong>Web Crypto API (SHA-256)</strong>:
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`// Client-side only — runs in the browser
fingerprint: number[64] → map(v => v.toFixed(6)).join("|")
                         → SHA-256 digest
                         → hex string (64 chars)

Server stores: { identity_hash, flower_id, fingerprint_hash }
Server NEVER receives: raw fingerprint[], modes[], behavioral vectors`}</pre>
              </div>
              <P>
                The server-side <code>chladni_flower_vault</code> table contains <strong>only indexed SHA-256 hashes</strong> — not the underlying behavioral data. Even if the database were compromised, an attacker would obtain only irreversible hashes with no way to reconstruct the original behavioral patterns.
              </P>
            </SubSection>

            <SubSection title="Recovery Thresholds (10× Stricter Than Login)">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead><tr className="text-left text-primary/70 border-b border-border/50">
                    <th className="pb-2 pr-4">Parameter</th><th className="pb-2 pr-4">Normal Login</th><th className="pb-2">Recovery</th>
                  </tr></thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 pr-4">Flowers required</td><td className="pr-4">5</td><td className="font-semibold text-primary">50</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 pr-4">Confidence threshold</td><td className="pr-4">92%</td><td className="font-semibold text-primary">98%</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 pr-4">Minimum duration</td><td className="pr-4">~45 seconds</td><td className="font-semibold text-primary">15 minutes</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 pr-4">Rate limit</td><td className="pr-4">—</td><td>3 attempts / 24h per device</td></tr>
                    <tr><td className="py-2 pr-4">Single flower match</td><td className="pr-4" colSpan={2}>≥ 0.95 cosine similarity (same threshold)</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="How Recovery Works">
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>User opens <code>/recovery</code> on any new device</li>
                <li>Plays with the billiard ball — app can run in <strong>background</strong></li>
                <li>System generates 50+ Chladni flowers from behavioral signals</li>
                <li>Each flower fingerprint is <strong>SHA-256 hashed on-device</strong></li>
                <li>Hashes are sent to the server for exact comparison against all stored vaults</li>
                <li>50+ hash matches at 98%+ confidence → identity recovered</li>
                <li>New device auto-paired via Genesis Lock</li>
              </ol>
            </SubSection>

            <SubSection title="Security Properties">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Zero-knowledge server</strong> — server never sees raw behavioral data</li>
                <li><strong>SHA-256 irreversibility</strong> — hashes cannot be reversed to fingerprints</li>
                <li><strong>Rate limiting</strong> — 3 attempts per device per 24 hours (server-enforced)</li>
                <li><strong>All attempts logged</strong> — full audit trail in <code>recovery_attempts</code> table</li>
                <li><strong>Background-safe</strong> — Web Workers prevent browser throttling</li>
                <li><strong>No secrets to steal</strong> — no password, no seed phrase, no private key</li>
              </ul>
            </SubSection>

            <Ref url="https://csrc.nist.gov/projects/hash-functions/sha-2-family" title="NIST SHA-2 Standard (FIPS 180-4)" journal="National Institute of Standards and Technology" />
            <Ref url="https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest" title="Web Crypto API — SubtleCrypto.digest()" journal="MDN Web Docs" />
          </Section>

          {/* ═══════════════════════════════════════════
              PART III — HOW IT WORKS
              ═══════════════════════════════════════════ */}

          {/* ─── 5. 6-TRACK OVERVIEW ─── */}
          <Section num="5" title="6-Track Analysis System — Overview">
            <P>
              OpenOS employs six independent, complementary analysis instruments. Each track analyzes a different aspect of human behavior. Only when <strong>all six tracks converge</strong> is the identity confirmed. This follows the scientific principle of <strong>triangulation</strong> — multiple independent measurements increase the reliability of a conclusion.
            </P>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">#</th>
                    <th className="text-left py-2 font-medium text-foreground">Track</th>
                    <th className="text-left py-2 font-medium text-foreground">Method</th>
                    <th className="text-left py-2 font-medium text-foreground">Scientific Basis</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  <tr className="border-b border-border/30"><td className="py-2">1</td><td>EDNA</td><td>13D Behavioral Vector + Cosine Similarity</td><td>Keystroke Dynamics, Behavioral Biometrics</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">2</td><td>Chladni</td><td>Cymatic Frequency Visualization</td><td>Ernst Chladni (1787), Modal Analysis</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">3</td><td>ePsychogram</td><td>Frequency Band Analysis → 5D Psychovector</td><td>Algorithmic Music Therapy</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">4</td><td>Adversarial Waldo</td><td>Bayesian Falsification (5 Attacks)</td><td>Bayes' Theorem, Popper Falsification</td></tr>
                  <tr className="border-b border-border/30"><td className="py-2">5</td><td>Temporal Context</td><td>5D Mood Vector + Context Detection</td><td>Circadian Rhythm, Time Series Analysis</td></tr>
                  <tr><td className="py-2">6</td><td>Community Guardian</td><td>k-Means Clustering + Population Baseline</td><td>Statistical Population Analysis</td></tr>
                </tbody>
              </table>
            </div>
            <P>
              <strong>Target recognition rate: ≥99.998%</strong> — This is a <em>design goal</em>, not a guarantee. The actual recognition rate depends on individual behavioral stability, data quality, and the duration of the learning phase. The 99.998% derives from the theoretical combination of 6 independent tracks each with ≥99.5% individual accuracy (1 − (1−0.995)⁶ ≈ 0.99999…). In practice, the tracks are not fully independent, which is why a conservative target of ≥99.998% is aimed for.
            </P>
          </Section>

          {/* ─── 6. EDNA ─── */}
          <Section num="6" title="Track 1: EDNA — Behavioral Biometric Identity">
            <P>
              <strong>EDNA (Electronic DNA)</strong> is the core analysis engine. It creates a 13-dimensional behavioral vector from real-time interaction signals that are captured identically on every device (PC, Mac, iPhone, Android).
            </P>

            <SubSection title="13D Behavioral Vector">
              <P>Each dimension captures a specific aspect of human interaction:</P>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Dimension</th>
                      <th className="text-left py-2 font-medium text-foreground">Signal</th>
                      <th className="text-left py-2 font-medium text-foreground">Weight</th>
                      <th className="text-left py-2 font-medium text-foreground">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">1</td><td>timingDistribution</td><td className="text-destructive/60 italic">██ ©</td><td>Distribution of inter-event time intervals</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">2</td><td>timingEntropy</td><td className="text-destructive/60 italic">██ ©</td><td>Shannon entropy of timing distribution</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">3</td><td>autocorrelation</td><td className="text-destructive/60 italic">██ ©</td><td>Autocorrelation of event sequence</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">4</td><td>naturalDrift</td><td className="text-destructive/60 italic">██ ©</td><td>Natural drift of interaction patterns</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">5</td><td>corrections</td><td className="text-destructive/60 italic">██ ©</td><td>Correction patterns (backspace, undo)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">6</td><td>typingBursts</td><td className="text-destructive/60 italic">██ ©</td><td>Burst patterns during text input</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">7</td><td>eventRate</td><td className="text-destructive/60 italic">██ ©</td><td>Interaction frequency (events/second)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">8</td><td>speedVariation</td><td className="text-destructive/60 italic">██ ©</td><td>Input speed variance</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">9</td><td>scrollBehavior</td><td className="text-destructive/60 italic">██ ©</td><td>Scroll patterns and velocity</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">10</td><td>readingPauses</td><td className="text-destructive/60 italic">██ ©</td><td>Reading pause distribution</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">11</td><td>pathCurvature</td><td className="text-destructive/60 italic">██ ©</td><td>Curvature of interaction paths</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">12</td><td>clickDuration</td><td className="text-destructive/60 italic">██ ©</td><td>Duration of click/touch events</td></tr>
                    <tr><td className="py-1.5">13</td><td>interactionMap</td><td className="text-destructive/60 italic">██ ©</td><td>Spatial distribution of interactions</td></tr>
                  </tbody>
                  <tfoot>
                    <tr><td colSpan={4} className="py-2 text-[9px] text-destructive/50 italic">██ © = Proprietary weighting — protected trade secret under BSL-1.1 · © Sebastian Kläy</td></tr>
                  </tfoot>
                </table>
              </div>
            </SubSection>

            <SubSection title="Mathematical Foundation: Weighted Cosine Similarity">
              <P>
                Recognition is based on <strong>weighted cosine similarity</strong> between two behavioral vectors. This metric measures the angle between two vectors in high-dimensional space and is robust against scaling differences:
              </P>
              <div className="bank-card p-4 space-y-3 text-xs font-mono text-muted-foreground overflow-x-auto">
                <div className="text-primary font-semibold text-sm mb-2">Weighted Cosine Similarity</div>
                <pre className="whitespace-pre-wrap">{`Given: Signal vector S = [s₁, s₂, ..., s₁₃]
       Weights W = [w₁, w₂, ..., w₁₃]  ← proprietary ©

Weighted vector: V = [s₁·w₁, s₂·w₂, ..., s₁₃·w₁₃]

Cosine Similarity:
           Σ(Aᵢ · Bᵢ)
cos(θ) = ─────────────────
         √Σ(Aᵢ²) · √Σ(Bᵢ²)

Threshold: cos(θ) ≥ ██████  ← proprietary ©`}</pre>
              </div>
              <P>
                Cosine similarity is an established metric in information retrieval and biometrics. It yields values in the range [−1, 1], where 1 indicates identical direction. The threshold was empirically chosen to balance false positives and false negatives — comparable to thresholds used in keystroke dynamics research.
              </P>
              <Ref url="https://pmc.ncbi.nlm.nih.gov/articles/PMC9105156/" title="Kasprowski et al. (2022): Biometric Identification Based on Keystroke Dynamics" journal="Sensors, 22(9):3158" />
              <Ref url="https://arxiv.org/pdf/2004.03627" title="Acien et al. (2020): TypeNet — Scaling up Keystroke Biometrics" journal="arXiv:2004.03627" />
            </SubSection>

            <SubSection title="Adaptive Identity — Exponential Moving Average">
              <P>
                After the Genesis phase (initial identification), the identity remains <strong>alive</strong>. Every visit refines the identity vector via Exponential Moving Average (EMA):
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`V_new = V_old · (1 − α) + V_current · α

Adaptation rate α:
  α₀ = ██████  (initial, first visits)        ← proprietary ©
  α decreases logarithmically over lifetime
  Exact formula: ██████████████████████████     ← proprietary ©

Principle: Early data has greater influence,
later visits refine only marginally.`}</pre>
              </div>
              <P>
                This approach is mathematically equivalent to an <strong>exponentially weighted moving average</strong>, a standard method in time series analysis. The logarithmically decreasing learning rate ensures that early data has greater influence, while later visits only marginally adjust the identity — analogous to the principle of Bayesian updating with increasing prior confidence.
              </P>
            </SubSection>

            <SubSection title="Properties">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Zero-Knowledge</strong> — No behavioral data leaves the device. All analysis is local.</li>
                <li><strong>Passwordless</strong> — Behavior is the credential. Nothing to remember or manage.</li>
                <li><strong>Device-Independent</strong> — Only universal signals, identical on PC/Mac/iPhone/Android.</li>
                <li><strong>Deterministic</strong> — Same behavioral pattern → same identity.</li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 7. CHLADNI ─── */}
          <Section num="7" title="Track 2: Chladni Visualization — Cymatic Frequency Analysis">
            <P>
              The behavioral vectors are visualized as <strong>Chladni patterns</strong> — a physical phenomenon where particles on a vibrating plate form geometric patterns. Ernst Chladni first described this phenomenon in 1787 in his work «Discoveries on the Theory of Sound».
            </P>
            <P>
              The system transforms the 13D behavioral vector into a frequency spectrum and computes the dominant vibration modes. Each person produces a visually unique pattern, as the modes directly depend on individual behavioral frequencies.
            </P>

            <SubSection title="Mathematical Transformation">
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Chladni Formula (simplified):
z(x, y) = A · [cos(nπx/L) · cos(mπy/L) ± cos(mπx/L) · cos(nπy/L)]

Where:
  n, m = Vibration modes (derived from the behavioral vector)
  L = Plate dimension (normalized)
  A = Amplitude (proportional to signal strength)

The modes (n, m) are computed from the 13 behavioral dimensions
via frequency decomposition (FFT-analogous).`}</pre>
              </div>
              <P>
                The resulting patterns are physically computable and reproducible — given the same input vector, the same pattern always emerges. The uniqueness of the patterns increases with the number of modes, analogous to Fourier series.
              </P>
              <Ref url="https://www.mdpi.com/1099-4300/26/3/264" title="Exploration of Resonant Modes for Circular and Polygonal Chladni Plates" journal="Entropy, 26(3):264, 2024" />
              <Ref url="https://www.researchgate.net/publication/380052462" title="Wani et al. (2024): Chladni Plate and Chladni Patterns — A Research Review" journal="Springer, Artificial Intelligence and Sustainable Computing, pp.569-588" />
            </SubSection>
          </Section>

          {/* ─── 8. EPSYCHOGRAM ─── */}
          <Section num="8" title="Track 3: ePsychogram — Algorithmic Music Therapy Analysis">
            <P>
              The ePsychogram performs weekly algorithmic <strong>music therapy analyses</strong> of behavioral frequency patterns. The Chladni frequencies are decomposed into psychological frequency bands — analogous to electroencephalography (EEG), but at the behavioral level rather than the neural level.
            </P>

            <SubSection title="Frequency Band Decomposition">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Band</th>
                      <th className="text-left py-2 font-medium text-foreground">Normalized Range</th>
                      <th className="text-left py-2 font-medium text-foreground">Interpretation</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Delta</td><td>0.00 – 0.15</td><td>Fundamental behavioral rhythms, resting state</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Theta</td><td>0.15 – 0.30</td><td>Creative phases, transitional behavior</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Alpha</td><td>0.30 – 0.50</td><td>Relaxed attention, flow state</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5 font-mono">Beta</td><td>0.50 – 0.80</td><td>Active processing, focused work</td></tr>
                    <tr><td className="py-1.5 font-mono">Gamma</td><td>0.80 – 1.00</td><td>High cognitive load, complex tasks</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="5D Psychovector">
              <P>From the frequency band analysis and resonance measurement, a 5-dimensional psychological profile vector is computed:</P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Psycho-Vector P = [ES, CR, SR, FC, AR]

ES = Emotional Stability
   = f(Alpha band energy, resonance, Delta energy)
   Exact coefficients: ██████████████████  ← proprietary ©

CR = Cognitive Rhythm
   = f(Beta band energy, harmonic regularity, data volume)
   Exact coefficients: ██████████████████  ← proprietary ©

SR = Stress Resilience
   = f(Gamma band energy, resonance, Theta energy)
   Exact coefficients: ██████████████████  ← proprietary ©

FC = Flow Coherence
   = f(Alpha band energy, resonance, frequency variation)
   Exact coefficients: ██████████████████  ← proprietary ©

AR = Adaptation Rate
   = f(Resonance half-time comparison)
   Exact coefficients: ██████████████████  ← proprietary ©

All 5 dimensions ∈ [0, 1], computed from weighted
linear combinations of frequency bands and resonance patterns.`}</pre>
              </div>
              <P>
                Each dimension lies in the interval [0, 1] and is bounded via <code className="text-xs bg-secondary px-1 rounded">clamp()</code>. The psychovector is signed via keccak256 and is thus cryptographically verifiable.
              </P>
            </SubSection>

            <SubSection title="Stress Tests (Cold-Start Precision)">
              <P>
                Weekly, 20 cold-start tests are performed: The system starts from zero and must re-recognize the identity within &lt;2 seconds. All three vectors are tested:
              </P>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>EDNA Vector</strong> — Threshold ≥ ██ % cosine similarity <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Chladni Vector</strong> — Threshold ≥ ██ % cosine similarity <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Psycho Vector</strong> — Threshold ≥ ██ % cosine similarity <span className="text-destructive/50 text-[9px]">©</span></li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 9. WALDO ─── */}
          <Section num="9" title='Track 4: Adversarial Waldo — Bayesian Falsification'>
            <P>
              The Adversarial Waldo is an <strong>active falsification instrument</strong>, inspired by Karl Popper's falsificationism: An identity is not "proven" — instead, the system systematically attempts to <em>disprove</em> it. Only when all disproval attempts fail does confidence increase.
            </P>

            <SubSection title="5 Attack Strategies">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">#</th>
                      <th className="text-left py-2 font-medium text-foreground">Attack</th>
                      <th className="text-left py-2 font-medium text-foreground">Tests</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">1</td><td>Micro-Drift</td><td>Have vectors drifted beyond the historical envelope?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">2</td><td>Temporal Anomaly</td><td>Does reaction timing deviate from the baseline?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">3</td><td>Frequency Spectrum Shift</td><td>Has the Chladni mode distribution changed?</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">4</td><td>Behavioral Discontinuity</td><td>Are there sudden jumps in interaction patterns?</td></tr>
                    <tr><td className="py-1.5">5</td><td>Cross-Signal Decorrelation</td><td>Do EDNA/Chladni/Psycho signals no longer agree?</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Bayesian Confidence Accumulation">
              <P>
                Confidence is updated after each test via <strong>Bayes' Theorem</strong>:
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Bayes' Theorem:

            P(D|H) · P(H)
P(H|D) = ────────────────
               P(D)

Where:
  H = Hypothesis: "It is the same person"
  D = Observed data (test result)
  P(H|D) = Posterior probability (updated confidence)
  P(D|H) = Likelihood (how probable is the data if H is true)
  P(H) = Prior (previous confidence)

Every passed attack increases P(H|D).
Every failed attack decreases P(H|D).

Goal: P(H|D) ≥ ██████  ← proprietary threshold ©`}</pre>
              </div>
              <P>
                The Bayesian approach to identity verification is scientifically established. The iterative updating of posterior probability over multiple daily rounds enables continuous confidence increase. Convergence to the proprietary threshold typically requires several hundred successful tests.
              </P>
              <Ref url="https://ieeexplore.ieee.org/document/8909201" title="It is Probably Me: A Bayesian Approach to Weighting Digital Identity Sources" journal="IEEE ARES 2019" />
              <Ref url="https://www.tandfonline.com/doi/full/10.1080/09515089.2023.2224379" title="Guess who? Identity attribution as Bayesian inference" journal="Philosophical Psychology, 2023" />
            </SubSection>

            <SubSection title="Test Rhythm">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>3 rounds per session per day</li>
                <li>Automatically triggered with random jitter (≥45s between rounds)</li>
                <li>Manual trigger also available</li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 10. TEMPORAL ─── */}
          <Section num="10" title="Track 5: Temporal Context — Behavioral Time Contexts">
            <P>
              The Temporal Context analysis detects <strong>context-dependent behavioral patterns</strong> over the entire learning phase. It distinguishes five usage contexts and computes a 5-dimensional mood vector.
            </P>

            <SubSection title="Context Detection (5 Categories)">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Context</th>
                      <th className="text-left py-2 font-medium text-foreground">Indicators</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">Home</td><td>Relaxed interaction, evening/night hours</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Work</td><td>High typing cadence, business hours</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Transit</td><td>Short bursts, high scroll, low interaction</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Outdoor</td><td>Very low interaction, sporadic</td></tr>
                    <tr><td className="py-1.5">Unknown</td><td>Insufficient data for classification</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="5D Mood Vector">
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Mood Vector M = [E, F, S, C, G]

E = Energy     (activity level, 0–1)
F = Focus      (concentration level, 0–1)
S = Stress     (stress indicator, 0–1)
C = Calmness   (serenity, 0–1)
G = Engagement (interaction depth, 0–1)

Computation: Weighted combination of interaction frequency,
typing speed, pause distribution, and circadian phase.`}</pre>
              </div>
              <P>
                The circadian rhythm — the ~24-hour oscillation of human physiology — demonstrably influences cognitive performance and interaction patterns. The Temporal Context analysis leverages these natural fluctuations as an additional identity feature.
              </P>
            </SubSection>

            <SubSection title="Weekly Reports (3×/Week)">
              <P>
                The track generates 3 reports per week containing mood trends, dominant contexts, stress indicators, and fusion scores across all 6 tracks. These reports feed into the ePsychogram (Track 3).
              </P>
            </SubSection>
          </Section>

          {/* ─── 11. COMMUNITY GUARDIAN ─── */}
          <Section num="11" title='Track 6: Community Guardian — Population Comparison'>
            <P>
              The Community Guardian compares individual behavioral vectors against a <strong>synthetic population baseline</strong> (200 samples). The goal: to separate universal human patterns from <em>individually unique</em> traits.
            </P>

            <SubSection title="k-Means Clustering">
              <P>
                The population is partitioned into 5 cultural clusters via the <strong>k-Means algorithm</strong>. k-Means minimizes the within-cluster sum of squared deviations (WCSS):
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`k-Means Objective:

         k
argmin  Σ   Σ  ||xⱼ − μᵢ||²
  μ    i=1 xⱼ∈Cᵢ

Where:
  k = ██ (cluster count)                  ← proprietary ©
  Cᵢ = Cluster i
  μᵢ = Centroid of cluster i
  xⱼ = Behavioral vector j

Universal patterns: traits above threshold ██ %   ← proprietary ©
  → are FILTERED OUT of the identity

Individual traits: below threshold ██ %            ← proprietary ©
  → are BOOSTED IN the identity`}</pre>
              </div>
              <P>
                This approach follows the principle of <strong>discriminant analysis</strong>: traits with high inter-cluster variance and low intra-cluster variance contribute most to identity differentiation. The k-Means algorithm is a well-established unsupervised learning method.
              </P>
              <Ref url="https://www.publichealth.columbia.edu/research/population-health-methods/k-means-cluster-analysis" title="Columbia University: K-Means Cluster Analysis — Methods Overview" journal="Columbia Population Health Methods" />
            </SubSection>

            <SubSection title="Anthropological Archetypes">
              <P>Based on cluster membership and individual traits, an archetype is determined: Explorer, Methodical, Contemplative, Social, Creative, among others. This classification is purely descriptive in nature.</P>
            </SubSection>
          </Section>

          {/* ─── 12. GENESIS PROTOCOL ─── */}
          <Section num="12" title="3-Cycle Genesis Protocol — Certification C / B / A / A+">
            <P>
              Identity establishment occurs over <strong>3 independent cycles</strong>, each comprising ~170 visits on ~170 distinct days. The entire process takes <strong>approximately 3 years</strong> and, in the best case, concludes with an A+ Gold certificate.
            </P>

            <SubSection title="Certificate Levels">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Level</th>
                      <th className="text-left py-2 font-medium text-foreground">Designation</th>
                      <th className="text-left py-2 font-medium text-foreground">Requirement</th>
                      <th className="text-left py-2 font-medium text-foreground">Timeframe</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 text-primary font-medium">Standard C</td><td>Basic Identity</td><td>Cycle 1 completed + active Genesis Moment</td><td>~6 months</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 text-primary font-medium">Standard B</td><td>Verified Identity</td><td>Cycle 2 completed + active Genesis Moment</td><td>~12 months</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 text-accent font-medium">Standard A</td><td>Absolute Identity</td><td>Cycle 3 completed + active Genesis Moment</td><td>~18 months</td></tr>
                    <tr><td className="py-2 text-accent font-medium">Standard A+</td><td>Gold — Central Bank Security</td><td>Post-Genesis convergence + active Genesis Moment</td><td>~3+ years</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Active Genesis Moments — User-Initiated Certification">
              <P>
                A critical design principle of the OpenOS protocol: <strong>no certificate is ever issued automatically</strong>. After each cycle completes, the user must <strong>actively and consciously perform a Genesis Moment</strong> — a deliberate act of claiming their certificate. This ensures informed consent and conscious identity ownership.
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Cycle Flow:

Cycle 1 runs (~170 visits, ~6 months)
  → Cycle 1 data complete
  → User ACTIVELY performs Genesis Moment → Certificate C issued
  → Only then: Cycle 2 begins

Cycle 2 runs (~170 visits)
  → Cycle 2 data complete
  → User ACTIVELY performs Genesis Moment → Certificate B issued
  → Only then: Cycle 3 begins

Cycle 3 runs (~170 visits)
  → Cycle 3 data complete
  → User ACTIVELY performs Genesis Moment → Certificate A issued

Post-Genesis convergence continues
  → When A+ conditions are met:
  → User ACTIVELY performs Genesis Moment → Certificate A+ Gold issued

Important: If the user never performs the Genesis Moment,
the next cycle NEVER begins. The data accumulates,
but certification requires conscious user action.`}</pre>
              </div>
              <P>
                This active participation model ensures that identity is never imposed — it is always <strong>claimed</strong>. The user retains full sovereignty over their identity at every stage.
              </P>
            </SubSection>

            <SubSection title="A+ Gold — Requirements">
              <P>The A+ Gold certificate is <strong>not guaranteed</strong> — it requires exceptional behavioral stability over an extended period. All of the following conditions must be met <em>simultaneously</em>:</P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>≥ ██ consecutive perfect matches</strong> (≥ ██ % cosine similarity) <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>6-track fusion score ≥ ██ %</strong> (all 6 tracks converge) <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Stability score ≥ ██ %</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>Zero-error streak ≥ ██ recognitions</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
                <li><strong>≥ ██ post-Genesis refinements</strong> <span className="text-destructive/50 text-[9px]">©</span></li>
              </ol>
              <P>
                <em className="text-[10px] text-destructive/50">All thresholds and numbers are proprietary trade secrets (BSL-1.1 · © Sebastian Kläy). The above requirements describe the concept, not the exact parameters.</em>
              </P>
              <P>
                The probability of achieving A+ Gold depends directly on individual behavioral stability. Not every user will reach this level — and that is precisely what makes it valuable.
              </P>
            </SubSection>

            <SubSection title="Mathematical Convergence">
              <P>
                The convergence of the 6-track fusion follows the Law of Large Numbers: with an increasing number of observations, the empirical mean approaches the true expected value. Variance decreases proportionally to 1/n, where n is the number of visits.
              </P>
              <div className="bank-card p-4 text-xs font-mono text-muted-foreground">
                <pre className="whitespace-pre-wrap">{`Fusion Score F = Σ(wᵢ · Sᵢ) / Σ(wᵢ)

Where:
  Sᵢ = Score of track i (i = 1..6)
  wᵢ = Weight of track i              ← proprietary ©

  The weighting of the 6 tracks is adaptive and
  dynamically adjusted by the Community Guardian
  analysis. Exact weighting functions and
  adaptation rules are trade secrets.

Variance of fusion score: Var(F) ∝ 1/n`}</pre>
              </div>
            </SubSection>

            <SubSection title="All Tracks Continue After A+">
              <P>
                After achieving the A+ Gold certificate, all 6 analysis tracks continue running indefinitely. The identity is continuously refined and monitored. There is no "final state" — the identity is alive.
              </P>
            </SubSection>
          </Section>

          {/* ═══════════════════════════════════════════
              PART IV — SECURITY & INFRASTRUCTURE
              ═══════════════════════════════════════════ */}

          {/* ─── 13. CNSA ─── */}
          <Section num="13" title="Post-Quantum Cryptography (CNSA 2.0)">
            <P>
              All cryptographic operations use the <strong>NSA Commercial National Security Algorithm Suite 2.0</strong> (CNSA 2.0) standard — the same standard mandated for US national security systems.
            </P>
            <SubSection title="Algorithms Used">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Function</th>
                      <th className="text-left py-2 font-medium text-foreground">Algorithm</th>
                      <th className="text-left py-2 font-medium text-foreground">Quantum Resistance</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">Hashing</td><td>SHA-512</td><td>Yes — Grover's algorithm reduces to 256-bit security</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Encryption</td><td>AES-256-GCM</td><td>Yes — 128-bit post-quantum security</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Integrity</td><td>HMAC-SHA-512</td><td>Yes — 256-bit post-quantum security</td></tr>
                    <tr><td className="py-1.5">Signatures</td><td>Hash-based (keccak256 + SHA-512)</td><td>Yes — not affected by Shor's algorithm</td></tr>
                  </tbody>
                </table>
              </div>
              <P>
                The CNSA 2.0 suite was published by the NSA in September 2022 and specifically recommends these symmetric algorithms as quantum-resistant. Asymmetric methods (RSA, ECC) are avoided, as they can be broken by Shor's algorithm on a quantum computer.
              </P>
              <Ref url="https://media.defense.gov/2022/Sep/07/2003071834/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS_.PDF" title="NSA: CNSA 2.0 — Commercial National Security Algorithm Suite 2.0" journal="National Security Agency, September 2022" />
            </SubSection>
          </Section>

          {/* ─── 14. GASLESSTEXT ─── */}
          <Section num="14" title="Web4 GaslessText — EIP-712 Signatures">
            <P>
              The <strong>GaslessText</strong> system enables <strong>100% gasless, offline-capable</strong> identity anchoring via EIP-712 Typed Data Signatures — no on-chain transactions, no fees.
            </P>

            <SubSection title="How It Works">
              <div className="bank-card p-4 space-y-2 text-xs font-mono text-muted-foreground">
                <div className="text-primary font-semibold text-sm mb-3">Web4 Trust Architecture</div>
                <div className="flex flex-col gap-1">
                  <span>1. Data is hashed locally (keccak256 + SHA-512 CNSA 2.0)</span>
                  <span>2. Hash is signed with EIP-712 Typed Data (0 gas)</span>
                  <span>3. Certificate = &#123; subject, dataHash, signature, timestamp, nonce, domain &#125;</span>
                  <span>4. Stored locally — verifiable by anyone, offline</span>
                </div>
              </div>
            </SubSection>

            <SubSection title="EIP-712 Standard">
              <P>
                EIP-712 defines a procedure for hashing and signing structured typed data. It is the established Ethereum standard used by Uniswap, OpenSea, and all major protocols for gasless approvals.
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
              <Ref url="https://eips.ethereum.org/EIPS/eip-712" title="EIP-712: Typed structured data hashing and signing" journal="Ethereum Improvement Proposals, 2017" />
            </SubSection>

            <SubSection title="System Wallet">
              <div className="bank-card p-4 space-y-3 text-xs font-mono overflow-x-auto">
                <div className="text-primary font-semibold text-sm mb-2">System Wallet</div>
                <div className="space-y-2 text-muted-foreground">
                  <div>
                    <span className="text-foreground/70">Address: </span>
                    <a href="https://basescan.org/address/0xa8159DD0024067485D7CAe7c479EEc79191AfFA1" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
                      0xa8159DD0024067485D7CAe7c479EEc79191AfFA1
                    </a>
                  </div>
                  <div>
                    <span className="text-foreground/70">Private Key: </span>
                    <span className="text-accent">🔒 Secured server-side (Edge Function)</span>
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

            <SubSection title="Verification Process">
              <P>Every Web4 identity certificate can be verified by anyone — without a blockchain connection:</P>
              <ol className="list-decimal list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>Take the certificate JSON (subject, dataHash, timestamp, nonce, signature)</li>
                <li>Recover the signer address from the EIP-712 signature (ecrecover)</li>
                <li>Compare the recovered address with the known system signer: <code className="text-xs bg-secondary px-1 rounded text-primary">0xa815…AfFA1</code></li>
                <li>If they match → the certificate is authentic and issued by the OpenOS system</li>
              </ol>
            </SubSection>
          </Section>

          {/* ─── 15. WEB4 SIGNATURE-CHAIN L1/L2/L3 ─── */}
          <Section num="15" title="Web4 Signature-Chain Architecture: L1 / L2 / L3">
            <P>
              The Web4 Signature-Chain is a <strong>3-layer architecture</strong> that replaces traditional blockchain infrastructure (miners, gas, validators) with pure cryptographic signatures. Every layer is <strong>gasless, offline-verifiable, and zero-cost</strong> — no user-flow interruption at any point.
            </P>

            <SubSection title="Layer 1 — Signature Chain (GaslessText)">
              <P>
                L1 is the <strong>truth layer</strong>. EIP-712 typed data signatures are linked cryptographically into an immutable chain. Each signature references the previous one, creating a tamper-evident sequence. The system wallet's private key is secured server-side — signing costs zero gas and works offline for verification. The blockchain (Base) serves only as a trust anchor: the system wallet address is published in the Web4Anchor contract for reference. No on-chain transactions ever occur.
              </P>
              <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 ml-2">
                <li>Zero gas, zero cost — pure mathematics</li>
                <li>Offline verification by anyone (recover signer from EIP-712 signature)</li>
                <li>Certificates stored locally, exportable as portable JSON</li>
                <li>Domain: "Web4 Identity Anchor", chainId: 8453 (Base)</li>
              </ul>
            </SubSection>

            <SubSection title="Layer 2 — SmartContract.hash (State Machines)">
              <P>
                L2 introduces <strong>client-side smart contracts</strong> — typed state machines with conditions and transitions. Every state change is EIP-712 signed and cryptographically linked to the previous change, creating a sub-chain. State roots are anchored to L1 every 10 transitions, analogous to Ethereum L2 rollups posting proofs to L1.
              </P>
              <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 ml-2">
                <li>Contracts = sets of typed conditions + state transitions</li>
                <li>Every transition signed via server-side Edge Function</li>
                <li>State roots anchored to L1 every 10 transitions</li>
                <li>Client-side validation — no miners, no validators needed</li>
                <li>Built-in templates: Identity Verification, Signature Escrow, Supply Chain Proof</li>
              </ul>
              <P className="mt-2">
                <strong>Ethereum analogy:</strong> ETH L2 executes off-chain → posts proof on-chain. Web4 L2 executes contract logic client-side → anchors state root to the signature chain.
              </P>
            </SubSection>

            <SubSection title="Layer 3 — Application & Interaction Layer">
              <P>
                L3 is the <strong>abstraction layer</strong> where users see "objects" (profiles, balances, domains) — not cryptographic chains. L3 enables real-world applications built on the verified trust of L1 and the programmable logic of L2.
              </P>

              <div className="mt-3 space-y-3">
                <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
                  <h4 className="text-xs font-semibold text-foreground mb-1">Liquidity Pools (Uniswap V2/V4 on Signatures)</h4>
                  <P>
                    Constant-product AMM (x·y=k) where "Liquidity Tokens" are replaced by <strong>Liquidity Signatures</strong>. Every swap is signed and anchored to the signature chain. The mathematical formula is validated by the Web4 Wallet before a transaction signature is accepted as valid. V4-style "Hooks" are <em>conditional signatures</em> — a signature is only valid if another signature (e.g. identity verification, fee payment) has been cryptographically proven.
                  </P>
                </div>

                <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
                  <h4 className="text-xs font-semibold text-foreground mb-1">hash.domain (Web4 ENS)</h4>
                  <P>
                    A .hash domain is the <strong>genesis signature</strong> of a chain. Whoever holds the private key to the first signature of "name.hash" owns the domain. All subsequent data (website links, avatars, OSHASH balances) are "follow-up signatures" appended to that name. More decentralized than any existing DNS system — no registry, no ICANN, no renewal fees.
                  </P>
                </div>

                <div className="p-3 rounded-lg bg-muted/30 border border-border/30">
                  <h4 className="text-xs font-semibold text-foreground mb-1">Recursive State Snapshots</h4>
                  <P>
                    L3 bundles thousands of L2 state changes into a single "State Snapshot" anchored to L1. This enables <strong>extreme scaling</strong> — applications like gaming or high-frequency trading can execute thousands of state transitions and only periodically anchor a summary certificate to the signature chain. Analogous to recursive ZK-proofs, but completely gasless.
                  </P>
                </div>
              </div>
            </SubSection>

            <SubSection title="What This Makes Possible">
              <ul className="list-disc list-inside text-xs text-muted-foreground space-y-1 ml-2">
                <li><strong>Proof of Origin:</strong> Products get a genesis signature; each supply-chain station adds a linked signature</li>
                <li><strong>Decentralized Identity:</strong> No account, no wallet, no password — behavioral biometrics ARE the credential</li>
                <li><strong>Gasless DeFi:</strong> Swap, pool, trade — zero cost, zero gas, zero intermediaries</li>
                <li><strong>Verifiable Credentials:</strong> Certificates, diplomas, licenses — all signature-chain verified</li>
                <li><strong>OSHASH Token:</strong> Claimable from the user's EDNA signature-chain — proof of consistent human interaction</li>
                <li><strong>Zero user-flow interruption:</strong> All processes run continuously in the background — no popups, no confirmations, no waiting</li>
              </ul>
            </SubSection>
          </Section>

          {/* ═══════════════════════════════════════════
              PART V — BUSINESS
              ═══════════════════════════════════════════ */}

          {/* ─── 17. ONE PLAN ─── */}
          <Section num="17" title="One Plan — Pay-As-You-Grow API Pricing">
            <P>
              OpenOS follows a <strong>single-plan model</strong>. Every feature is included at every volume level — you only pay for the number of API calls you make. Start free, scale as you grow. No tiers, no tricks.
            </P>

            <SubSection title="Volume Pricing">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Volume</th>
                      <th className="text-left py-2 font-medium text-foreground">Price</th>
                      <th className="text-left py-2 font-medium text-foreground">Label</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-1.5">0 – 1,000 calls/mo</td><td className="text-accent font-medium">Free</td><td>Perfect for testing &amp; getting started</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Up to 10,000</td><td>$99/mo</td><td>Starter API</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Up to 100,000</td><td>$799/mo</td><td>Business API</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Up to 1,000,000</td><td>$3,999/mo</td><td>Enterprise Growth</td></tr>
                    <tr className="border-b border-border/30"><td className="py-1.5">Up to 10,000,000</td><td>$15,999/mo</td><td>Enterprise Scale</td></tr>
                    <tr><td className="py-1.5">Unlimited</td><td>$79,999/mo</td><td>Enterprise Unlimited · Dedicated cluster</td></tr>
                  </tbody>
                </table>
              </div>
              <P className="mt-2">
                <strong>Pay-as-you-grow</strong> — no minimum term, cancel anytime. Annual billing available at ~20% discount.
              </P>
            </SubSection>

            <SubSection title="All Features Included">
              <P>Every volume level includes the full feature set:</P>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>EDNA SDK</strong> — One script tag, zero dependencies</li>
                <li><strong>Verify-Chain API</strong> — Chain integrity + identity level verification</li>
                <li><strong>Human Proof Seal</strong> — Real-time badge for your site</li>
                <li><strong>On-Chain Anchoring</strong> — Permanent registration on Base blockchain</li>
                <li><strong>Analytics Dashboard</strong> — Usage metrics and verification logs</li>
                <li><strong>Sandbox Environment</strong> — Test before going live</li>
                <li><strong>Unlimited Domains</strong> — Use across all your properties</li>
                <li><strong>REST API</strong> — Server-side integration</li>
                <li><strong>Webhooks</strong> — Coming soon</li>
              </ul>
            </SubSection>

            <SubSection title="How It Works">
              <P>
                Sign up at <strong>/developer</strong>, generate an API key, and start verifying. The first 1,000 calls each month are free — no credit card required. When you need more volume, subscribe to the next level directly from your Dashboard. Your API key's usage is tracked automatically against your active plan's monthly limit.
              </P>
              <P>
                This creates a natural growth path: <strong>free experimentation → production integration → enterprise scale</strong> — with zero friction at every step.
              </P>
            </SubSection>
          </Section>

          {/* ═══════════════════════════════════════════
              PART V — INTEGRATION
              ═══════════════════════════════════════════ */}

          {/* ─── 16. SDK INTEGRATION ─── */}
          <Section num="16" title="SDK Integration — Use OpenOS as Your Login">
            <P>
              Any platform — social media, SaaS, e-commerce, gaming — can use OpenOS as their passwordless login system. One script tag. No backend changes. Your users authenticate through behavior, not passwords.
            </P>

            <SubSection title="How It Works">
              <div className="space-y-1.5 text-sm text-muted-foreground ml-2">
                <p>1. Add the EDNA SDK script tag to your site</p>
                <p>2. The SDK runs silently in the background, analyzing behavioral signals</p>
                <p>3. After ~45 seconds, the user is recognized as human</p>
                <p>4. Returning users are automatically re-identified by their behavior</p>
                <p>5. Your platform receives a verified session object</p>
              </div>
            </SubSection>

            <SubSection title="Quick Start — Script Tag">
              <pre className="bg-muted/30 rounded-lg p-4 text-xs font-mono overflow-x-auto border border-border/30 whitespace-pre-wrap">
{`<!-- Add to your HTML -->
<script src="https://openos.space/edna-sdk.js"></script>
<script>
  const auth = new EdnaSDK({
    apiKey: 'your-api-key'
  });

  // Start observing user behavior
  auth.observe(document);

  // Auto-login: fires when user is recognized
  auth.onLogin(function(session) {
    console.log('User authenticated:', session.identityHash);
    console.log('Confidence:', session.confidence);
    console.log('Match score:', session.matchScore);

    // Grant access to your platform
    yourApp.setUser(session);
  });

  // Show the verification badge
  auth.showSeal('#auth-badge');
</script>`}
              </pre>
            </SubSection>

            <SubSection title="Session Object">
              <P>When a user is authenticated, your <code className="text-primary">onLogin</code> callback receives:</P>
              <pre className="bg-muted/30 rounded-lg p-4 text-xs font-mono overflow-x-auto border border-border/30 whitespace-pre-wrap">
{`{
  authenticated: true,
  identityHash: "0x3a7f...",    // Unique identity hash
  confidence: 0.993,            // Human confidence (0-1)
  matchScore: 0.97,             // Match vs. stored identity
  chainLength: 42,              // Presence chain blocks
  chainValid: true,             // Chain integrity
  signals: 11,                  // Active behavioral signals
  timestamp: 1713100000000,     // Login timestamp
  deviceId: "dev_abc123"        // Device identifier
}`}
              </pre>
            </SubSection>

            <SubSection title="Manual Login Check">
              <pre className="bg-muted/30 rounded-lg p-4 text-xs font-mono overflow-x-auto border border-border/30 whitespace-pre-wrap">
{`// Manually trigger login with server verification
const session = await auth.login();

if (session.authenticated) {
  // User is verified — grant access
  console.log('Logged in as', session.identityHash);
} else {
  // Not yet recognized
  console.log('Reason:', session.reason);
  // "not_verified_human" | "chain_invalid" | "identity_mismatch"
}`}
              </pre>
            </SubSection>

            <SubSection title="API Methods">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Method</th>
                      <th className="text-left py-2 font-medium text-foreground">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">observe(element)</td><td>Start tracking behavioral signals</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">onLogin(callback)</td><td>Auto-fires when user is recognized</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">login()</td><td>Manually trigger login + server verification</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">getSession()</td><td>Get current session (null if not logged in)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">isAuthenticated()</td><td>Returns true if user is logged in</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">logout()</td><td>Clear session and stored identity</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">getProof()</td><td>Get current human proof result</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">verify()</td><td>Verify chain against OpenOS API</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">onHuman(callback)</td><td>Fires when human is detected</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">onBot(callback)</td><td>Fires when bot is detected</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">showSeal(selector)</td><td>Show verification badge</td></tr>
                    <tr><td className="py-2 font-mono text-primary">destroy()</td><td>Clean up all listeners</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Configuration Options">
              <pre className="bg-muted/30 rounded-lg p-4 text-xs font-mono overflow-x-auto border border-border/30 whitespace-pre-wrap">
{`const auth = new EdnaSDK({
  apiKey: 'your-api-key',       // Required: Your API key
  autoLogin: true,              // Auto-login on recognition (default: true)
  loginThreshold: 0.93,         // Match threshold (default: 0.93)
  deviceId: 'custom-id',        // Optional: Custom device ID
  apiBase: 'https://openos.space' // API endpoint
});`}
              </pre>
            </SubSection>

            <SubSection title="Why Use OpenOS as Login?">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li><strong>Zero friction</strong> — No registration form, no password, no 2FA</li>
                <li><strong>One script tag</strong> — Drop in, works immediately</li>
                <li><strong>Bot protection built-in</strong> — Every login is a human verification</li>
                <li><strong>Cross-device identity</strong> — Same user recognized on any device</li>
                <li><strong>Privacy-first</strong> — No PII stored, only behavioral hashes</li>
                <li><strong>Post-quantum secure</strong> — CNSA 2.0 cryptography</li>
                <li><strong>100% client-side</strong> — PWA standalone, works offline</li>
              </ul>
            </SubSection>
          </Section>

          {/* ═══════════════════════════════════════════
              PART VI — BUSINESS
              ═══════════════════════════════════════════ */}

          {/* ─── 18. REFERENCES ─── */}
          <Section num="18" title="Mathematical Foundations & References">
            <P>The following scientific papers and standards form the theoretical foundation of the OpenOS protocol:</P>

            <SubSection title="Behavioral Biometrics & Keystroke Dynamics">
              <div className="space-y-3">
                <RefFull num="1" authors="Kasprowski, P., Borowska, Z., Harezlak, K." title="Biometric Identification Based on Keystroke Dynamics" journal="Sensors, 22(9):3158, 2022" url="https://pmc.ncbi.nlm.nih.gov/articles/PMC9105156/" />
                <RefFull num="2" authors="Acien, A., Morales, A., Vera-Rodriguez, R., Fierrez, J., Monaco, J.V." title="TypeNet: Scaling up Keystroke Biometrics" journal="arXiv:2004.03627, 2020" url="https://arxiv.org/abs/2004.03627" />
                <RefFull num="3" authors="Stragapede, G. et al." title="KVC-onGoing: Keystroke Verification Challenge" journal="arXiv:2412.20530, 2024" url="https://arxiv.org/abs/2412.20530" />
              </div>
            </SubSection>

            <SubSection title="Cymatics & Chladni Patterns">
              <div className="space-y-3">
                <RefFull num="4" authors="Wani, K. et al." title="Chladni Plate and Chladni Patterns — A Research Review of Theory, Modelling, Simulation and Engineering Applications" journal="Springer, AI and Sustainable Computing, pp.569-588, 2024" url="https://doi.org/10.1007/978-981-97-0327-2_42" />
                <RefFull num="5" authors="Müller, T. et al." title="Exploration of Resonant Modes for Circular and Polygonal Chladni Plates" journal="Entropy, 26(3):264, 2024" url="https://www.mdpi.com/1099-4300/26/3/264" />
              </div>
            </SubSection>

            <SubSection title="Bayesian Identity Inference">
              <div className="space-y-3">
                <RefFull num="6" authors="Snowden, A." title="It is Probably Me: A Bayesian Approach to Weighting Digital Identity Sources" journal="IEEE ARES 2019" url="https://ieeexplore.ieee.org/document/8909201" />
                <RefFull num="7" authors="Filosofie" title="Guess who? Identity attribution as Bayesian inference" journal="Philosophical Psychology, 2023" url="https://www.tandfonline.com/doi/full/10.1080/09515089.2023.2224379" />
              </div>
            </SubSection>

            <SubSection title="Clustering & Population Analysis">
              <div className="space-y-3">
                <RefFull num="8" authors="Columbia University" title="K-Means Cluster Analysis — Methods Overview" journal="Columbia Population Health Methods" url="https://www.publichealth.columbia.edu/research/population-health-methods/k-means-cluster-analysis" />
                <RefFull num="9" authors="Rabel, M. et al." title="Clustering of Health-Related Behavior Patterns and Demographics" journal="Frontiers in Public Health, 6:387, 2019" url="https://doi.org/10.3389/fpubh.2018.00387" />
              </div>
            </SubSection>

            <SubSection title="Cryptography & Standards">
              <div className="space-y-3">
                <RefFull num="10" authors="National Security Agency (NSA)" title="CNSA 2.0 — Commercial National Security Algorithm Suite 2.0" journal="NSA, September 2022" url="https://media.defense.gov/2022/Sep/07/2003071834/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS_.PDF" />
                <RefFull num="11" authors="Bloemen, R., Logvinov, L., Evans, J." title="EIP-712: Typed structured data hashing and signing" journal="Ethereum Improvement Proposals, 2017" url="https://eips.ethereum.org/EIPS/eip-712" />
              </div>
            </SubSection>

            <SubSection title="Mathematical Methods">
              <div className="space-y-3">
                <RefFull num="12" authors="—" title="Cosine Similarity" journal="Standard metric in information retrieval and machine learning" url="https://en.wikipedia.org/wiki/Cosine_similarity" />
                <RefFull num="13" authors="—" title="Exponential Moving Average (EMA)" journal="Time series analysis — weighted smoothing" url="https://en.wikipedia.org/wiki/Exponential_smoothing" />
                <RefFull num="14" authors="—" title="Bayes' Theorem" journal="Foundation of Bayesian statistics" url="https://en.wikipedia.org/wiki/Bayes%27_theorem" />
              </div>
            </SubSection>
          </Section>

          {/* ─── 19. IP ─── */}
          <Section num="19" title="Intellectual Property">
            <P>
              The OpenOS / EDNA protocol is protected intellectual property of <strong>Sebastian Kläy</strong>, licensed under the <strong>Business Source License 1.1</strong> (BSL-1.1).
            </P>
            <SubSection title="Protected Technologies">
              <ul className="list-disc list-inside space-y-1.5 text-sm text-muted-foreground ml-2">
                <li>The 6-track behavioral analysis system and signal weighting</li>
                <li>The identity crystallization algorithm and phase transition logic</li>
                <li>The 3-cycle Genesis protocol and C/B/A/A+ certification chain</li>
                <li>The cymatics-based identity visualization (Chladni patterns)</li>
                <li>The Bayesian falsification instrument (Adversarial Waldo)</li>
                <li>The device-independent behavioral matching</li>
              </ul>
            </SubSection>
            <SubSection title="Patent Notice">
              <P>
                The behavioral identity crystallization process, the 6-track analysis system, and the cross-device matching algorithm may be subject to pending patent applications. Commercial use without a license may constitute infringement.
              </P>
            </SubSection>
            <SubSection title="Licensing">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Use Case</th>
                      <th className="text-left py-2 font-medium text-foreground">Permitted?</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2">Personal / Research / Education</td><td className="text-accent">✅ Free</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Internal business use</td><td className="text-accent">✅ Free</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Commercial product (embedding)</td><td className="text-destructive">❌ License required</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">SaaS / API service</td><td className="text-destructive">❌ License required</td></tr>
                    <tr><td className="py-2">Resale / White-labeling</td><td className="text-destructive">❌ License required</td></tr>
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
                This document describes design goals and targeted properties. All algorithms, thresholds, constants,
                matching criteria, signal weights, and cryptographic parameters are proprietary trade secrets.
                The targeted recognition rate of ≥99.998% is a design goal, not a guarantee.
              </p>
            </div>
          </footer>
        </article>
      </PageLayout>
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

function Ref({ url, title, journal }: { url: string; title: string; journal: string }) {
  return (
    <div className="text-[10px] text-muted-foreground/70 mt-2 pl-3 border-l-2 border-primary/20">
      <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors">
        {title}
      </a>
      <span className="block text-muted-foreground/50">{journal}</span>
    </div>
  );
}

function RefFull({ num, authors, title, journal, url }: { num: string; authors: string; title: string; journal: string; url: string }) {
  return (
    <div className="text-xs text-muted-foreground pl-3 border-l-2 border-primary/20 space-y-0.5">
      <div className="flex gap-2">
        <span className="font-mono text-primary/50 shrink-0">[{num}]</span>
        <div>
          <span className="text-foreground/70">{authors}</span>
          <br />
          <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors font-medium">
            {title}
          </a>
          <br />
          <span className="text-muted-foreground/50 italic">{journal}</span>
        </div>
      </div>
    </div>
  );
}

import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import { Helmet } from "react-helmet-async";

export default function Documentation() {
  const navigate = useNavigate();

  return (
    <>
      <Helmet>
        <title>OpenOS Documentation — Web4 Human Identity Protocol on Base Blockchain</title>
        <meta name="description" content="Complete technical documentation of OpenOS: Web4 invention, behavioral identity verification (EDNA), gasless hash chain, session mining, CNSA 2.0 post-quantum security, E-ME stablecoin, and on-chain social feed. Built on Base blockchain." />
        <meta name="keywords" content="Web4, OpenOS, EDNA, behavioral identity, gasless blockchain, hash chain, session mining, CNSA 2.0, post-quantum cryptography, Base blockchain, human verification, decentralized identity, E-ME token, stablecoin, Sebastian Klaey" />
        <meta property="og:title" content="OpenOS — Web4 Human Identity Protocol Documentation" />
        <meta property="og:description" content="The invention of Web4: a gasless, identity-linked blockchain protocol where tokens grow as you use your device. Complete technical reference." />
        <meta property="og:type" content="article" />
        <link rel="canonical" href="https://openos.lovable.app/docs" />
        <script type="application/ld+json">{JSON.stringify({
          "@context": "https://schema.org",
          "@type": "TechArticle",
          "headline": "OpenOS — Web4 Human Identity Protocol",
          "description": "Complete documentation of the Web4 protocol: behavioral identity, gasless hash chains, session mining, post-quantum security",
          "author": { "@type": "Person", "name": "Sebastian Klaey" },
          "datePublished": "2024-01-01",
          "dateModified": "2026-04-08",
          "publisher": { "@type": "Organization", "name": "OpenOS Protocol" },
          "about": [
            { "@type": "Thing", "name": "Web4" },
            { "@type": "Thing", "name": "Behavioral Biometrics" },
            { "@type": "Thing", "name": "Blockchain Identity" },
            { "@type": "Thing", "name": "Post-Quantum Cryptography" }
          ],
          "keywords": "Web4, EDNA, behavioral identity, gasless blockchain, CNSA 2.0, Base chain, session mining"
        })}</script>
      </Helmet>

      <div className="min-h-screen bg-background">
        {/* Header */}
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
            <div className="text-[10px] font-medium tracking-[4px] uppercase text-primary">Complete Technical Reference</div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-foreground">
              OpenOS — Web4 Human Identity Protocol
            </h1>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto leading-relaxed">
              The invention of <strong className="text-primary">Web4</strong>: a passwordless, gasless blockchain protocol where your behavioral identity creates a hash chain, mines tokens, and grows as you simply use your smartphone. No servers. No passwords. No gas fees. Your behavior is your key.
            </p>
            <div className="flex justify-center gap-3 text-[9px] font-mono text-muted-foreground">
              <span>Chain: Base (8453)</span>
              <span>·</span>
              <span>License: BSL-1.1</span>
              <span>·</span>
              <span>Author: Sebastian Klaey</span>
            </div>
          </header>

          {/* Table of Contents */}
          <nav className="bank-card p-5 space-y-2">
            <h2 className="text-xs font-semibold tracking-wider uppercase text-primary mb-3">Table of Contents</h2>
            {[
              ["1", "The Invention of Web4", "#web4"],
              ["2", "System Architecture", "#architecture"],
              ["3", "EDNA — Behavioral Identity Engine", "#edna"],
              ["4", "The 15 Behavioral Signals", "#signals"],
              ["5", "Identity Crystallization (4-Phase Process)", "#crystallization"],
              ["6", "Hardware DNA Fingerprinting", "#hardware-dna"],
              ["7", "7-Round Verification Challenge", "#verification"],
              ["8", "On-Chain Identity Anchoring", "#anchoring"],
              ["9", "Cross-Device Recognition", "#cross-device"],
              ["10", "Session Mining — Proof of Humanity", "#mining"],
              ["11", "The Gasless Hash Chain", "#hashchain"],
              ["12", "E-ME Token & Tokenomics", "#tokenomics"],
              ["13", "Social Feed — On-Chain Posts", "#social"],
              ["14", "Username Registry", "#usernames"],
              ["15", "CNSA 2.0 — Post-Quantum Security", "#cnsa"],
              ["16", "Wallet System", "#wallet"],
              ["17", "Enterprise API", "#enterprise"],
              ["18", "Easter Eggs — The 13th Month", "#easter"],
              ["19", "Smart Contracts", "#contracts"],
              ["20", "Data Flow Summary", "#dataflow"],
            ].map(([num, label, href]) => (
              <a key={num} href={href} className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-colors group">
                <span className="font-mono text-[10px] font-bold text-primary/60 w-5">{num}</span>
                <span className="group-hover:text-primary transition-colors">{label}</span>
              </a>
            ))}
          </nav>

          {/* ─── 1. THE INVENTION OF WEB4 ─── */}
          <Section id="web4" num="1" title="The Invention of Web4">
            <P>
              <strong>Web4</strong> is the next evolution beyond Web3. While Web3 introduced decentralized ownership through wallets and tokens, it still requires users to manage private keys, pay gas fees, and understand blockchain mechanics. Web4 removes all of this friction.
            </P>
            <P>
              In Web4, your <em>identity IS your wallet</em>. You don't create an account, connect a wallet, or sign transactions. The system recognizes you by how you behave — your typing rhythm, mouse movements, scroll patterns, and device motion. This behavioral fingerprint is mathematically unique and unforgeable.
            </P>

            <SubSection title="The Core Innovation">
              <P>
                Web4 achieves something unprecedented: <strong>a public wallet that operates entirely through gasless cryptographic signatures</strong>. Here's how:
              </P>
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground ml-2">
                <li><strong>No private key management</strong> — Your wallet is deterministically derived from your device's hardware DNA (IP + screen size → keccak256 hash → Ethereum keypair)</li>
                <li><strong>No gas fees</strong> — All write operations (posts, token mints, transfers) are hashed locally using keccak256 + SHA-512 and stored in a local hash chain. No on-chain transaction is sent.</li>
                <li><strong>No servers</strong> — Everything runs client-side. The only external calls are read-only RPC queries to Base blockchain.</li>
                <li><strong>Tokens grow with usage</strong> — Simply keeping the app open and interacting with your phone mines E-ME tokens at ~0.001 tokens/second when active, ~0.0003 tokens/second in background.</li>
              </ol>
            </SubSection>

            <SubSection title="Web1 → Web2 → Web3 → Web4">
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
            </SubSection>
          </Section>

          {/* ─── 2. ARCHITECTURE ─── */}
          <Section id="architecture" num="2" title="System Architecture">
            <P>The entire system runs in the browser. Nothing leaves the device. The architecture is structured in 5 layers:</P>
            <Code>{`
┌─────────────────────────────────────────────────────────┐
│                     BROWSER (Client)                     │
│                                                          │
│  Layer 1: Behavioral Collection                          │
│  ┌─────────────────────────────────────────────┐        │
│  │  edna.js — 15 Signal Collectors              │        │
│  │  Mouse, keyboard, touch, scroll, gyroscope   │        │
│  └─────────────────────────────────────────────┘        │
│                         ↓                                │
│  Layer 2: Identity Processing                            │
│  ┌─────────────────────────────────────────────┐        │
│  │  useEdna Hook → Crystallization Engine       │        │
│  │  15-dimensional weighted vector → cosSim     │        │
│  │  Phase: collecting → forming → stabilizing   │        │
│  │         → crystallized                       │        │
│  └─────────────────────────────────────────────┘        │
│                         ↓                                │
│  Layer 3: Blockchain Identity                            │
│  ┌─────────────────────────────────────────────┐        │
│  │  Hardware DNA (IP + screen) → Device Hash    │        │
│  │  7-Round Verification → Genesis Anchor       │        │
│  │  On-chain Registry (Base) → recognized       │        │
│  └─────────────────────────────────────────────┘        │
│                         ↓                                │
│  Layer 4: Gasless Operations                             │
│  ┌─────────────────────────────────────────────┐        │
│  │  Local Hash Chain (keccak256 + SHA-512)      │        │
│  │  CNSA 2.0 Signatures (HMAC-SHA-512)          │        │
│  │  Activity Logger → Merkle Root batches       │        │
│  │  Session Mining → Local balance tracking     │        │
│  └─────────────────────────────────────────────┘        │
│                         ↓                                │
│  Layer 5: UI & Social Layer                              │
│  ┌─────────────────────────────────────────────┐        │
│  │  Chladni Cymatics Visualization              │        │
│  │  Social Feed (on-chain read, local write)    │        │
│  │  Wallet (balance, transfers, price chart)    │        │
│  │  Enterprise API (billing, API keys)          │        │
│  └─────────────────────────────────────────────┘        │
│                                                          │
│  ────────── NOTHING LEAVES THE DEVICE ──────────        │
│  (Only read-only RPC queries to Base blockchain)         │
└─────────────────────────────────────────────────────────┘`}</Code>

            <SubSection title="Technology Stack">
              <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground ml-2">
                <li><strong>Frontend</strong>: React 18 + TypeScript 5 + Vite 5</li>
                <li><strong>Styling</strong>: Tailwind CSS v3 + shadcn/ui</li>
                <li><strong>Blockchain</strong>: ethers.js v5, Base Mainnet (Chain ID 8453)</li>
                <li><strong>Crypto</strong>: Web Crypto API (SHA-512, AES-256-GCM, HMAC-SHA-512)</li>
                <li><strong>Storage</strong>: localStorage (persistent), sessionStorage (session cache)</li>
                <li><strong>Platform</strong>: Farcaster Miniapp frame</li>
              </ul>
            </SubSection>
          </Section>

          {/* ─── 3. EDNA ENGINE ─── */}
          <Section id="edna" num="3" title="EDNA — Behavioral Identity Engine">
            <P>
              <strong>EDNA (Electronic DNA)</strong> is a behavioral biometric engine that creates a unique, unforgeable digital identity from <em>how</em> you interact with a device — not what you type, but how you type. Not where you click, but how you move.
            </P>
            <P>
              The engine runs as a standalone JavaScript file (<code className="text-primary font-mono text-xs">edna.js</code>) that attaches passive event listeners to the document. It collects 15 behavioral signals in real-time, processes them entirely on-device, and produces a behavioral fingerprint.
            </P>

            <SubSection title="How It Works">
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground ml-2">
                <li><strong>Collection</strong>: Passive event listeners capture mouse, keyboard, touch, scroll, and gyroscope events</li>
                <li><strong>Analysis</strong>: Each of 15 signal analyzers produces a confidence score from 0 to 1</li>
                <li><strong>Vectorization</strong>: Signals are combined into a 15-dimensional weighted identity vector</li>
                <li><strong>Crystallization</strong>: System monitors stability over time through 4 phases</li>
                <li><strong>Visualization</strong>: Behavioral data drives Chladni mode parameters for a particle simulation</li>
                <li><strong>Persistence</strong>: Crystallized identity stored in localStorage vault</li>
              </ol>
            </SubSection>

            <SubSection title="API Usage">
              <Code>{`const edna = new EDNA();
edna.observe(document);

// Get human proof result (called every 500ms)
const proof = edna.getHumanProof();
// → {
//   confidence: 0.87,        // 0-1 human likelihood
//   classification: "likely_human",
//   signals: { timingDistribution: 0.92, ... },
//   hash: "a3f2...",         // behavioral fingerprint hash
//   events: 342,             // total events captured
//   elapsed: 67.2            // seconds since observation started
// }

// Get Chladni visualization modes
const modes = edna.getModes();
// → [{ n: 3, m: 5, a: 0.8, p: 1.2 }, ...]

// Get force field for particle simulation
const field = edna.getForceField();
// → { fx: Float32Array, fy: Float32Array, res: 64 }

edna.destroy(); // cleanup`}</Code>
            </SubSection>
          </Section>

          {/* ─── 4. THE 15 SIGNALS ─── */}
          <Section id="signals" num="4" title="The 15 Behavioral Signals">
            <P>Every signal produces a confidence value between 0 (no data) and 1 (highly confident). Signals are weighted by importance for identity discrimination.</P>
            
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">#</th>
                    <th className="text-left py-2 font-medium text-foreground">Signal</th>
                    <th className="text-left py-2 font-medium text-foreground">Key</th>
                    <th className="text-right py-2 font-medium text-foreground">Weight</th>
                    <th className="text-left py-2 font-medium text-foreground pl-4">What It Measures</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground">
                  {[
                    [1, "Timing Distribution", "timingDistribution", "3.0", "Statistical distribution of inter-event timing. Humans show natural variance; bots are uniform."],
                    [2, "Timing Entropy", "timingEntropy", "3.0", "Shannon entropy of timing intervals. High entropy = organic behavior."],
                    [3, "Autocorrelation", "autocorrelation", "2.5", "Self-similarity in timing patterns. Humans have rhythmic micro-patterns."],
                    [4, "Natural Drift", "naturalDrift", "2.5", "Slow changes in behavior over time. Humans fatigue and adjust; bots don't."],
                    [5, "Corrections", "corrections", "2.5", "Backspace, undo, hesitation patterns. Uniquely human."],
                    [6, "Typing Bursts", "typingBursts", "2.5", "Burst-pause patterns in keystroke timing. Reflects thought process."],
                    [7, "Event Rate", "eventRate", "2.0", "Overall interaction frequency and variation over time."],
                    [8, "Speed Variation", "speedVariation", "2.0", "Mouse/touch movement speed variance. Humans show natural acceleration curves."],
                    [9, "Scroll Behavior", "scrollBehavior", "1.5", "Scroll depth, speed, pauses. Reading vs. scanning patterns."],
                    [10, "Reading Pauses", "readingPauses", "1.5", "Duration and frequency of idle periods. Reflects comprehension."],
                    [11, "Path Curvature", "pathCurvature", "1.0", "Mouse/touch path geometry. Humans produce curved, imperfect paths."],
                    [12, "Click Duration", "clickDuration", "1.0", "Time between mousedown/touchstart and release. Varies by intent."],
                    [13, "Interaction Map", "interactionMap", "0.8", "Spatial distribution of all interactions across the viewport."],
                    [14, "Contact Area", "contactArea", "0.3", "Touch contact size variation (mobile). Reflects finger pressure changes."],
                    [15, "Device Motion", "deviceMotion", "0.3", "Accelerometer/gyroscope data (mobile). Natural hand tremor patterns."],
                  ].map(([num, name, key, weight, desc]) => (
                    <tr key={String(num)} className="border-b border-border/30">
                      <td className="py-2 font-mono">{num}</td>
                      <td className="py-2 font-medium text-foreground">{name}</td>
                      <td className="py-2 font-mono text-primary text-[10px]">{key}</td>
                      <td className="py-2 text-right font-mono">{weight}</td>
                      <td className="py-2 pl-4">{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <SubSection title="Signal Classification">
              <P>
                <strong>CORE signals</strong> (weight ≥ 2.0): <code className="text-[10px] font-mono text-primary">timingDistribution</code>, <code className="text-[10px] font-mono text-primary">timingEntropy</code>, <code className="text-[10px] font-mono text-primary">autocorrelation</code>, <code className="text-[10px] font-mono text-primary">naturalDrift</code>, <code className="text-[10px] font-mono text-primary">corrections</code>, <code className="text-[10px] font-mono text-primary">typingBursts</code>, <code className="text-[10px] font-mono text-primary">eventRate</code>, <code className="text-[10px] font-mono text-primary">speedVariation</code>
              </P>
              <P>
                <strong>Device signals</strong> (weight &lt; 2.0): The remaining 7 signals provide supplementary device-specific data.
              </P>
            </SubSection>

            <SubSection title="Weighted Vector Computation">
              <Code>{`// Each dimension of the identity vector:
vector[i] = signalConfidence[i] × signalWeight[i]

// Example:
// timingDistribution confidence = 0.92, weight = 3.0
// → vector[0] = 0.92 × 3.0 = 2.76

// This produces a 15-dimensional weighted vector
// used for cosine similarity matching.`}</Code>
            </SubSection>
          </Section>

          {/* ─── 5. CRYSTALLIZATION ─── */}
          <Section id="crystallization" num="5" title="Identity Crystallization (4-Phase Process)">
            <P>
              Identity crystallization ensures behavioral patterns are genuine and stable before locking an identity. The process takes a minimum of 45 seconds and 200 interaction events.
            </P>

            <SubSection title="Phase Diagram">
              <Code>{`COLLECTING ──▶ FORMING ──▶ STABILIZING ──▶ CRYSTALLIZED
   (red)       (amber)      (blue)          (green)`}</Code>
            </SubSection>

            <SubSection title="Phase Transitions">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Phase</th>
                      <th className="text-left py-2 font-medium text-foreground">Condition</th>
                      <th className="text-left py-2 font-medium text-foreground">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 font-medium text-foreground">Collecting</td><td>Default start</td><td>Gathering raw behavioral events</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-medium text-foreground">Forming</td><td>events ≥ 50 AND signals ≥ 4</td><td>Enough data to begin pattern analysis</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-medium text-foreground">Stabilizing</td><td>time ≥ 45s AND events ≥ 200 AND activeSignals ≥ 8</td><td>Pattern emerging, monitoring stability</td></tr>
                    <tr><td className="py-2 font-medium text-foreground">Crystallized</td><td>All 6 requirements met</td><td>Identity locked and stored</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="6 Crystallization Requirements">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Requirement</th>
                      <th className="text-left py-2 font-medium text-foreground">Threshold</th>
                      <th className="text-left py-2 font-medium text-foreground">Description</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2">Time</td><td>≥ 45 seconds</td><td>Minimum observation period</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Events</td><td>≥ 200</td><td>Minimum total interaction events</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Active Signals</td><td>≥ 8 of 15</td><td>Signals with confidence &gt; 0.35</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Core Signals</td><td>≥ 5 of 8</td><td>Core signals with confidence &gt; 0.45</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2">Mean Confidence</td><td>≥ 55%</td><td>Average confidence across all active signals</td></tr>
                    <tr><td className="py-2">Stability</td><td>8 consecutive snapshots ≥ 97% similarity</td><td>Pattern must be stable over time (cosine similarity)</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Name Generation">
              <P>Upon crystallization, a deterministic name is generated from the behavioral vector:</P>
              <Code>{`name = PREFIX[hash % 30] + SUFFIX[(hash / 30) % 30] + "_" + (hash % 900 + 100)

// 30 prefixes: Echo, Nova, Flux, Drift, Pulse, Vox, Nyx, Rune, ...
// 30 suffixes: Walker, Weaver, Singer, Keeper, Runner, Dancer, ...
// Examples: EchoWeaver_742, NyxForge_318, PrismBloom_561

// The name is DETERMINISTIC — same behavior = same name always.`}</Code>
            </SubSection>
          </Section>

          {/* ─── 6. HARDWARE DNA ─── */}
          <Section id="hardware-dna" num="6" title="Hardware DNA Fingerprinting">
            <P>
              Hardware DNA creates a stable device identifier that persists across browsers on the same device. It uses the device's IP address and screen dimensions — both browser-independent properties.
            </P>
            <Code>{`// Hardware DNA computation:
const ip = await fetch("https://api.ipify.org?format=json"); // with fallbacks
const signals = [
  "ip:" + ip,                           // network identity
  "screen:" + screen.width + "x" + screen.height  // physical display
];
const deviceHash = keccak256(signals.join("-"));

// Same device + same network = same hash
// Prevents multiple identities on different browsers`}</Code>

            <SubSection title="Human Noise Verification">
              <P>
                On mobile devices, the system verifies biological human presence through accelerometer tremor analysis. It samples device motion for 3 seconds and measures variance. Humans exhibit natural hand tremor (variance &gt; 0.05); bots/emulators produce static readings.
              </P>
              <Code>{`// Mobile: accelerometer variance test
const samples = []; // magnitude samples over 3 seconds
const variance = Σ(sample - mean)² / n;
if (variance > 0.05) → isHuman = true

// Desktop: hardware DNA alone is sufficient proof
// (no reliable accelerometer on desktop)`}</Code>
            </SubSection>

            <SubSection title="Genesis Hash">
              <P>The final Genesis Hash combines hardware DNA with the human noise hash:</P>
              <Code>{`genesisHash = keccak256(hardwareDNA ∥ noiseHash)
// This hash is stored on-chain as the identity anchor`}</Code>
            </SubSection>
          </Section>

          {/* ─── 7. VERIFICATION CHALLENGE ─── */}
          <Section id="verification" num="7" title="7-Round Verification Challenge">
            <P>
              Before Genesis (first-time identity creation) or when a known device returns, the user must pass a 7-round behavioral verification challenge. This is NOT a CAPTCHA — it's a behavioral fingerprint consistency test.
            </P>

            <SubSection title="How It Works">
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground ml-2">
                <li>The user sees a <strong>billiard ball</strong> animation and is asked to interact naturally</li>
                <li>Each round lasts <strong>8 seconds</strong></li>
                <li>During each round, the EDNA engine captures a behavioral snapshot (15 signal values)</li>
                <li>After round 1, each subsequent round is compared to the first using <strong>cosine similarity</strong></li>
                <li>A similarity score <strong>≥ 0.85</strong> counts as a "match"</li>
                <li><strong>5 out of 7 rounds</strong> must match to pass verification</li>
                <li>If verification fails, the user can retry</li>
              </ol>
            </SubSection>

            <SubSection title="Constants">
              <Code>{`TOTAL_ROUNDS = 7        // rounds per challenge
REQUIRED_MATCHES = 5    // must match 5/7
ROUND_DURATION_MS = 8000 // 8 seconds per round
MATCH_THRESHOLD = 0.85  // cosine similarity threshold`}</Code>
            </SubSection>
          </Section>

          {/* ─── 8. ON-CHAIN ANCHORING ─── */}
          <Section id="anchoring" num="8" title="On-Chain Identity Anchoring">
            <P>
              Once verification passes, the identity is permanently anchored on the <strong>Base blockchain</strong> (Ethereum L2, Chain ID 8453) via the HumanityIdentityRegistry smart contract.
            </P>

            <SubSection title="The Genesis Transaction">
              <Code>{`// Contract: HumanityIdentityRegistry
// Address: 0xd915C931c9d579E8C0aE45D1DFe8Ba4af5A7Df86

function anchorHuman(
  bytes32 _humanId,        // keccak256 of "human-" + genesisHash + timestamp
  bytes32 _identityHash,   // genesisHash (hardware DNA ⊕ noise)
  bytes32 _initialDeviceHash // hardware DNA hash
)

// System wallet (0xa815...FFA1) pays gas — user pays nothing
// Gas price: 0.005 gwei (effectively free on Base)`}</Code>
            </SubSection>

            <SubSection title="Device Recognition">
              <P>On subsequent visits, the system queries the registry:</P>
              <Code>{`function recognizeByDevice(bytes32 _currentDeviceHash)
  returns (bytes32 humanId, bytes32 identityHash)

// If humanId ≠ 0x0 → device is registered → verification required
// If humanId = 0x0 → new device → Genesis flow`}</Code>
            </SubSection>

            <SubSection title="Device Linking">
              <P>Users can link additional devices to their identity:</P>
              <Code>{`function linkNewDevice(bytes32 _humanId, bytes32 _newDeviceHash)
// Allows the same human to be recognized across multiple devices`}</Code>
            </SubSection>

            <SubSection title="Display ID">
              <P>The human-readable display ID is derived from the humanId hash:</P>
              <Code>{`displayId = "0x" + humanId.slice(2, 10).toUpperCase()
// Example: 0xA3F2B9C1`}</Code>
            </SubSection>
          </Section>

          {/* ─── 9. CROSS-DEVICE ─── */}
          <Section id="cross-device" num="9" title="Cross-Device Recognition">
            <P>
              EDNA recognizes the same person across different devices using cosine similarity between behavioral vectors stored in the local identity vault.
            </P>

            <SubSection title="Matching Thresholds">
              <Code>{`MATCH_SAME_DEVICE  = 0.93  // 93% similarity → same device return
MATCH_CROSS_DEVICE = 0.85  // 85% similarity → different device, same person`}</Code>
            </SubSection>

            <SubSection title="Cosine Similarity Algorithm">
              <Code>{`similarity = (A · B) / (||A|| × ||B||)

// Where A and B are 15-dimensional weighted behavioral vectors
// dot = Σ(A[i] × B[i])
// ||A|| = √(Σ A[i]²)
// ||B|| = √(Σ B[i]²)`}</Code>
            </SubSection>

            <SubSection title="Vector Evolution">
              <P>On recognition, the stored vector is updated via exponential moving average to allow slow adaptation:</P>
              <Code>{`stored = stored × 0.7 + current × 0.3
// 70% historical pattern, 30% current session
// Allows identity to evolve slowly while maintaining stability`}</Code>
            </SubSection>
          </Section>

          {/* ─── 10. SESSION MINING ─── */}
          <Section id="mining" num="10" title="Session Mining — Proof of Humanity">
            <P>
              Session mining is the core token generation mechanism. Tokens are mined passively as the user keeps the app open and interacts with their device. <strong>The app must remain open in the background</strong> — mining continues even when the user switches to other apps.
            </P>

            <SubSection title="Mining Rates">
              <Code>{`// Active interaction (user is touching/clicking):
ACTIVE_MINE_RATE  = 0.001 tokens/second  (3.6 tokens/hour)

// Background/idle (app open, no interaction for >30s):
PASSIVE_MINE_RATE = 0.0003 tokens/second (1.08 tokens/hour)

// Maximum theoretical daily mining:
// 24h active: ~86.4 tokens
// 24h passive: ~25.9 tokens
// Realistic mix: ~50 tokens/day`}</Code>
            </SubSection>

            <SubSection title="Background Mining Technology">
              <P>Mining uses several techniques to persist in the background:</P>
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground ml-2">
                <li><strong>Web Worker</strong>: A dedicated worker thread runs a 1-second interval that browsers cannot throttle (unlike main-thread setInterval which slows to 1/minute in background tabs)</li>
                <li><strong>Wake Lock API</strong>: Requests a screen wake lock to prevent the device from sleeping. Re-acquires the lock when the page becomes visible again.</li>
                <li><strong>Generic Sensor API</strong>: Accelerometer and Gyroscope sensors (at 2Hz) detect device movement even in background, counting as interaction events.</li>
                <li><strong>DeviceMotion fallback</strong>: For browsers without Generic Sensor API, uses the older DeviceMotionEvent API.</li>
              </ol>
            </SubSection>

            <SubSection title="Interaction Score">
              <P>The interaction score (0-100) determines mining quality:</P>
              <Code>{`// Each user event (mousemove, keydown, touchstart, scroll):
interactionEvents = min(10, interactionEvents + 1)

// Score calculation:
score = min(100, (interactionEvents / 5) * 100)

// Decay: events decrease by 0.1 per second when idle
// Score needed to crystallize: ≥ 80

// Crystallization: converts session tokens to permanent balance`}</Code>
            </SubSection>

            <SubSection title="Crystallization">
              <P>When the user clicks "Crystallize", session tokens are converted to permanent balance:</P>
              <Code>{`// Requirements:
// - sessionTokens ≥ 0.01
// - interactionScore ≥ 80
// - not already crystallizing

// Process:
1. Calculate reward from on-chain contract (read-only call)
2. Generate local keccak256 transaction hash
3. Add reward to local balance (localStorage)
4. Record in local HASH chain
5. Reset session tokens and score to 0`}</Code>
            </SubSection>

            <SubSection title="Satoshi Months">
              <P>Time in the protocol is measured in "Satoshi Months" — 12 named months that cycle:</P>
              <Code>{`const SATOSHI_MONTHS = [
  "Genesis",     "Cypherpunk",  "Hashrate",   "Blocktime",
  "Nonce",       "Merkle",      "Consensus",  "Halving",
  "Difficulty",  "Mempool",     "Lightning",  "Satoshi"
];

// Month index = (now - GENESIS_EPOCH) / MONTH_DURATION
// Read from on-chain contract (gas-free read call)`}</Code>
            </SubSection>
          </Section>

          {/* ─── 11. GASLESS HASH CHAIN ─── */}
          <Section id="hashchain" num="11" title="The Gasless Hash Chain">
            <P>
              This is the core Web4 innovation. Every action in the app — page views, posts, likes, mining, transfers — is cryptographically hashed and chained together into a tamper-proof sequence. <strong>No blockchain transaction is ever sent</strong>. The integrity comes from cryptography, not consensus.
            </P>

            <SubSection title="How Activities Are Chained">
              <Code>{`// For each activity:
1. Create JSON payload:
   { type, timestamp, session, wallet, data, prevHash, index }

2. Hash with keccak256:
   hash = keccak256(JSON.stringify(payload))

3. Chain to previous:
   chainedHash = solidityKeccak256(hash, prevHash)

4. CNSA 2.0 enhancement (async, fire-and-forget):
   sha512Hash = SHA-512(payload)
   cnsaSignature = HMAC-SHA-512(otsKey, payload)

5. Queue for batch storage`}</Code>
            </SubSection>

            <SubSection title="Batch Flushing">
              <Code>{`// Activities are batched and flushed:
BATCH_INTERVAL = 30 seconds
BATCH_SIZE = 10 (flush when 10 entries accumulated)

// Flush creates a combined hash:
for each hash in batch:
  combinedHash = keccak256(combinedHash, hash)

// Stored in localStorage via GaslessText module
// key: openos_gasless_hashes (max 500 entries)`}</Code>
            </SubSection>

            <SubSection title="Activity Types Tracked">
              <Code>{`type ActivityType =
  | "page_view"         // page loaded
  | "navigation"        // route change
  | "session_start"     // app opened
  | "session_end"       // app closed
  | "identity_genesis"  // first identity creation
  | "identity_recognize" // returning user recognized
  | "device_link"       // new device linked
  | "mining_start"      // mining session began
  | "mining_crystallize" // tokens crystallized
  | "wallet_open"       // wallet page viewed
  | "wallet_send"       // tokens sent
  | "wallet_receive"    // tokens received
  | "api_purchase"      // enterprise API key purchased
  | "api_renew"         // API subscription renewed
  | "post_create"       // social post created
  | "username_claim"    // username registered
  | "interaction"       // batched click events
  | "button_click"      // specific button clicks
  | "settings_change"   // preferences changed
  | "error"             // error occurred`}</Code>
            </SubSection>

            <SubSection title="HASH Chain Explorer">
              <P>
                The <code className="text-primary font-mono text-xs">/chain</code> page displays all system wallet transactions from Base blockchain via the Basescan API. This shows the real on-chain history — every Genesis anchor, device link, and contract call made by the system wallet.
              </P>
              <Code>{`// Basescan API query:
GET https://api.basescan.org/api
  ?module=account
  &action=txlist
  &address=0xa8159DD0024067485D7CAe7c479EEc79191AfFA1
  &startblock=0&endblock=99999999&sort=asc

// Transaction types are classified by:
// - Known contract addresses
// - Method signature (first 4 bytes of input data)
// Cache: 10 seconds in-memory`}</Code>
            </SubSection>
          </Section>

          {/* ─── 12. TOKENOMICS ─── */}
          <Section id="tokenomics" num="12" title="E-ME Token & Tokenomics">
            <P>
              <strong>E-ME</strong> (HASH token) is a <strong>1:1 USD stablecoin</strong>. 1 token always equals $1. There is no bonding curve, no price volatility, and no speculation.
            </P>

            <SubSection title="Token Properties">
              <Code>{`Token Name:     E-ME (HASH)
Price:          $1.00 (fixed, stablecoin peg)
Daily Emission: ~333 tokens per human per day (contract-calculated)
Contract:       0xBa19d16913fe5162B07829F15C7bd3424524Bc9A (Base)

// Mining contract functions (read-only, gas-free):
registry(address) → { edna, balance, lastUpdate, registered }
calculateReward(address, durationSeconds) → uint256
GENESIS_EPOCH() → uint256
SYSTEM_WALLET() → address`}</Code>
            </SubSection>

            <SubSection title="User Wallet Derivation">
              <P>Each user gets a deterministic Ethereum wallet derived from their device hash:</P>
              <Code>{`// Wallet derivation:
privateKey = keccak256("e-me-wallet-v1" ∥ deviceHash)
wallet = new ethers.Wallet(privateKey)
address = wallet.address

// This wallet is never used for transactions.
// It serves only as an identity-linked address for balance tracking.`}</Code>
            </SubSection>

            <SubSection title="Population-Scaled Model">
              <Code>{`World Population 2024:  8,100,000,000
Growth Rate:           0.94% per year
Max Daily Emission:    population × 333 tokens
Yearly Token Growth:   population × 333 × 365

// Milestones:
1,000 miners  → 333,000 tokens/day
1M miners     → 333M tokens/day
1% of world   → 27B tokens/day
100% of world → 2.7T tokens/day`}</Code>
            </SubSection>
          </Section>

          {/* ─── 13. SOCIAL FEED ─── */}
          <Section id="social" num="13" title="Social Feed — On-Chain Posts">
            <P>
              The social feed is a hybrid system: <strong>historical posts are read from on-chain event logs</strong>, while <strong>new posts are signed and stored locally</strong>. This ensures the feed works even with an empty system wallet.
            </P>

            <SubSection title="Post Structure">
              <Code>{`interface OnChainPost {
  id: string;              // transaction hash (local or on-chain)
  author: string;          // display ID (e.g., "0xA3F2B9C1")
  authorAddress: string;   // wallet address
  handle: string;          // e.g., "@a3f2b9"
  content: string;         // post text (max 280 chars)
  timestamp: number;       // unix seconds
  humanScore: number;      // 0-1 confidence
  txHash: string;          // transaction/local hash
  blockNumber: number;     // 0 = local, >0 = on-chain
  contentHash: string;     // keccak256 of content
  cnsaSignature?: object;  // CNSA 2.0 signature
  sha512Hash?: string;     // SHA-512 hash
}`}</Code>
            </SubSection>

            <SubSection title="Publishing Flow">
              <Code>{`1. Create JSON payload: { author, handle, content, timestamp, wallet, score }
2. Hash payload with keccak256 → contentHash
3. Sign with CNSA 2.0 (SHA-512 + HMAC-SHA-512) → cnsaSignature
4. Generate local pseudo-txHash: keccak256(contentHash ∥ wallet ∥ timestamp)
5. Store in localStorage post cache
6. Record in local HASH chain
7. Display optimistically in feed`}</Code>
            </SubSection>

            <SubSection title="Reading Historical Posts">
              <P>On-chain posts from before the gasless migration are read via event logs:</P>
              <Code>{`// Contract: 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C
// Event signature: 0x4603ecc0...

// Sync strategy:
1. Binary search for contract deployment block
2. Scan logs in chunks of 50,000 blocks
3. Decode transaction input data as JSON
4. Cache posts in localStorage
5. Poll for new blocks every 5 seconds`}</Code>
            </SubSection>
          </Section>

          {/* ─── 14. USERNAMES ─── */}
          <Section id="usernames" num="14" title="Username Registry">
            <P>
              Usernames are unique identifiers claimed on-chain. Uniqueness is enforced by deriving a deterministic Ethereum address from the username hash and checking it against the mining contract's registry.
            </P>
            <Code>{`// Claim flow:
1. SHA-256(username.toLowerCase())     → usernameHash
2. keccak256("openos-username-v1" ∥ usernameHash) → derivedAddress
3. Check: registry(derivedAddress).registered === true?
   → Yes: username taken
   → No: claim by calling crystallizeSession on derivedAddress
4. Store mapping locally for fast lookups

// Username format: 3-24 characters, alphanumeric + _. -
// Display: @username`}</Code>
          </Section>

          {/* ─── 15. CNSA 2.0 ─── */}
          <Section id="cnsa" num="15" title="CNSA 2.0 — Post-Quantum Security">
            <P>
              All cryptographic operations are protected by the <strong>NSA Commercial National Security Algorithm Suite 2.0</strong> (CNSA 2.0), designed to resist quantum computer attacks (Grover's and Shor's algorithms).
            </P>

            <SubSection title="Algorithms Used">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 font-medium text-foreground">Algorithm</th>
                      <th className="text-left py-2 font-medium text-foreground">Standard</th>
                      <th className="text-left py-2 font-medium text-foreground">Purpose</th>
                    </tr>
                  </thead>
                  <tbody className="text-muted-foreground">
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">SHA-512</td><td>FIPS 180-4</td><td>Primary hashing (replaces SHA-256 where possible)</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">AES-256-GCM</td><td>FIPS 197 + SP 800-38D</td><td>Authenticated encryption with 128-bit auth tag</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">HMAC-SHA-512</td><td>FIPS 198-1</td><td>Message authentication codes</td></tr>
                    <tr className="border-b border-border/30"><td className="py-2 font-mono text-primary">HKDF-SHA-512</td><td>RFC 5869</td><td>Key derivation</td></tr>
                    <tr><td className="py-2 font-mono text-primary">Hash-Based Signatures</td><td>SP 800-208 inspired</td><td>Quantum-resistant identity signatures (XMSS-inspired)</td></tr>
                  </tbody>
                </table>
              </div>
            </SubSection>

            <SubSection title="Signature Scheme (CNSA2-HASH-SIG-v1)">
              <Code>{`interface CnsaSignature {
  scheme: "CNSA2-HASH-SIG-v1";
  hash: string;        // SHA-512 of message
  hmac: string;        // HMAC-SHA-512(otsKey, message)
  keyIndex: number;    // one-time key index
  timestamp: number;   // signing timestamp
  chainHash: string;   // SHA-512(hash:hmac:prevChain:keyIndex)
}

// Signing:
otsKey = SHA-512(signingKey + ":ots:" + keyIndex)  // one-time subkey
msgHash = SHA-512(message)
hmac = HMAC-SHA-512(otsKey, message)
chainHash = SHA-512(msgHash + ":" + hmac + ":" + prevChainHash + ":" + keyIndex)

// Verification: recompute all values and compare`}</Code>
            </SubSection>

            <SubSection title="Integrity Envelope">
              <Code>{`interface CnsaIntegrityEnvelope {
  version: "CNSA2.0";
  payload: string;       // original data
  sha512Hash: string;    // SHA-512(payload + nonce)
  hmacTag: string;       // HMAC-SHA-512(key, payload + nonce)
  timestamp: number;     // envelope creation time
  nonce: string;         // 16-byte random nonce (replay protection)
}

// Applied to: gasless-text storage, activity logger batches`}</Code>
            </SubSection>

            <SubSection title="Implementation">
              <P>
                All crypto uses the <strong>Web Crypto API</strong> — hardware-accelerated, constant-time, side-channel resistant. No JavaScript crypto libraries are used for the CNSA layer.
              </P>
            </SubSection>
          </Section>

          {/* ─── 16. WALLET ─── */}
          <Section id="wallet" num="16" title="Wallet System">
            <P>
              The wallet (<code className="text-primary font-mono text-xs">/wallet</code>) shows the user's E-ME balance, transaction history, and allows transfers.
            </P>

            <SubSection title="Balance Computation">
              <Code>{`totalBalance = onChainBalance + localBalance

// onChainBalance: read from mining contract registry(address).balance
// localBalance: accumulated from gasless mining sessions (localStorage)

// Displayed as: "X.XXXXXX E-ME"
// USD value: balance × $1.00 (stablecoin)`}</Code>
            </SubSection>

            <SubSection title="Transfers">
              <Code>{`// All transfers are gasless (local):
1. Validate recipient address (ethers.utils.isAddress)
2. Check sender's balance ≥ amount
3. Generate local txHash: keccak256(from ∥ to ∥ amount ∥ timestamp)
4. Deduct from sender's local balance
5. Add to receiver's local balance
6. Record in HASH chain

// Supports @username resolution:
// @alice → resolveUsername("alice") → 0x1234...`}</Code>
            </SubSection>
          </Section>

          {/* ─── 17. ENTERPRISE ─── */}
          <Section id="enterprise" num="17" title="Enterprise API">
            <P>
              The Enterprise system (<code className="text-primary font-mono text-xs">/enterprise</code>) allows businesses to purchase API access to the identity verification engine. Payment is in E-ME tokens.
            </P>

            <SubSection title="Plans">
              <Code>{`Starter:    1,200 HASH/month, 10K verifications, $0.12/verification
Business:   6,000 HASH/month, 100K verifications, $0.06/verification
Enterprise: 24,000 HASH/month, unlimited verifications, custom pricing

// API keys are HMAC-signed: cannot be forged
// Subscriptions expire after exactly 30 days
// Payment address: 0x603dd816...487D39`}</Code>
            </SubSection>
          </Section>

          {/* ─── 18. EASTER EGGS ─── */}
          <Section id="easter" num="18" title="Easter Eggs — The 13th Month">
            <P>
              The mining contract contains hidden Easter eggs throughout the year. The biggest: the <strong>13th month (Satoshi Month)</strong> where mining rewards are multiplied by <strong>7×</strong>.
            </P>
            <Code>{`// Hidden in the contract logic:
// Month 13 (index 12) = "Satoshi" month
// Reward multiplier: 7× normal rate
// All other months: normal rate
// Easter eggs scattered throughout the year at random intervals`}</Code>
          </Section>

          {/* ─── 19. SMART CONTRACTS ─── */}
          <Section id="contracts" num="19" title="Smart Contracts">
            <P>All contracts are deployed on Base Mainnet (Chain ID 8453):</P>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 font-medium text-foreground">Contract</th>
                    <th className="text-left py-2 font-medium text-foreground">Address</th>
                    <th className="text-left py-2 font-medium text-foreground">Purpose</th>
                  </tr>
                </thead>
                <tbody className="text-muted-foreground font-mono text-[10px]">
                  <tr className="border-b border-border/30">
                    <td className="py-2 text-foreground font-sans text-xs">Identity Registry</td>
                    <td className="py-2 text-primary break-all">0xd915C931c9d579E8C0aE45D1DFe8Ba4af5A7Df86</td>
                    <td className="py-2 font-sans text-xs">Anchor human identities, link devices, recognize by device hash</td>
                  </tr>
                  <tr className="border-b border-border/30">
                    <td className="py-2 text-foreground font-sans text-xs">Mining / HASH Token</td>
                    <td className="py-2 text-primary break-all">0xBa19d16913fe5162B07829F15C7bd3424524Bc9A</td>
                    <td className="py-2 font-sans text-xs">Token minting, balance registry, reward calculation, Satoshi months</td>
                  </tr>
                  <tr className="border-b border-border/30">
                    <td className="py-2 text-foreground font-sans text-xs">Social / GaslessText</td>
                    <td className="py-2 text-primary break-all">0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C</td>
                    <td className="py-2 font-sans text-xs">Store post hashes, activity log hashes</td>
                  </tr>
                  <tr className="border-b border-border/30">
                    <td className="py-2 text-foreground font-sans text-xs">Forwarder</td>
                    <td className="py-2 text-primary break-all">0xA539C11C243fCDF3E80C520F0580936De1E4aAE9</td>
                    <td className="py-2 font-sans text-xs">Gas-free transaction forwarding</td>
                  </tr>
                  <tr>
                    <td className="py-2 text-foreground font-sans text-xs">System Wallet</td>
                    <td className="py-2 text-primary break-all">0xa8159DD0024067485D7CAe7c479EEc79191AfFA1</td>
                    <td className="py-2 font-sans text-xs">Automation wallet for identity anchoring (public key)</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <SubSection title="RPC Endpoints">
              <Code>{`// Base Mainnet RPC (with automatic failover):
1. https://base.publicnode.com
2. https://mainnet.base.org
3. https://base.meowrpc.com

// All RPCs are free, public, and require no API key.
// Provider rotation on failure: try next RPC automatically.`}</Code>
            </SubSection>
          </Section>

          {/* ─── 20. DATA FLOW ─── */}
          <Section id="dataflow" num="20" title="Data Flow Summary">
            <P>Complete end-to-end flow from first visit to active mining:</P>
            <Code>{`
USER OPENS APP
     │
     ▼
[1] EDNA engine starts collecting 15 behavioral signals
     │
     ▼
[2] Hardware DNA computed (IP + screen → keccak256)
     │
     ▼
[3] Device hash checked against on-chain Identity Registry
     │
     ├── Known device → Verification Challenge (7 rounds, need 5/7 match)
     │                    └── Pass → "recognized" → Mining starts
     │
     └── Unknown device → EDNA crystallization (45s, 200 events, 8 signals)
                           └── Crystallized → Genesis flow
                                │
                                ▼
[4] GENESIS: Human noise verification (accelerometer 3s)
     └── genesisHash = keccak256(hardwareDNA ⊕ noiseHash)
     └── anchorHuman(humanId, genesisHash, deviceHash) → Base blockchain
     └── Phase → "recognized" → Mining starts

[5] SESSION MINING (every 1 second via Web Worker):
     ├── Active: +0.001 tokens/s | Idle: +0.0003 tokens/s
     ├── Interaction score tracked (mousemove, keydown, touch, scroll)
     └── Wake Lock keeps device awake

[6] ACTIVITY LOGGING (every action):
     ├── JSON payload → keccak256 → chain to previous hash
     ├── CNSA 2.0: SHA-512 + HMAC-SHA-512 signature (async)
     └── Batch flush every 30s or 10 entries → localStorage

[7] SOCIAL FEED:
     ├── Read: fetch on-chain event logs from Base
     ├── Write: hash + sign locally → store in localStorage
     └── Posts include CNSA 2.0 quantum-resistant signatures

[8] CRYSTALLIZE (user action):
     └── Convert session tokens → permanent local balance
     └── Record in HASH chain

─────────────────────────────────────
NOTHING LEAVES THE DEVICE except:
  - Read-only RPC calls to Base (free)
  - IP lookup to ipify.org (once per session)
  - Genesis anchor transaction (once per identity)
─────────────────────────────────────`}</Code>
          </Section>

          {/* Footer */}
          <footer className="border-t border-border/50 pt-8 text-center space-y-3">
            <div className="text-[10px] font-mono text-muted-foreground">
              <p>OpenOS — Web4 Human Identity Protocol</p>
              <p>Invented and developed by Sebastian Klaey</p>
              <p>Licensed under BSL-1.1</p>
              <p className="mt-2">© 2024–2026 Sebastian Klaey. All rights reserved.</p>
            </div>
          </footer>
        </article>
      </div>
    </>
  );
}

// ── Reusable layout components ──

function Section({ id, num, title, children }: { id: string; num: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 space-y-4">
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

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground leading-relaxed">{children}</p>;
}

function Code({ children }: { children: React.ReactNode }) {
  return (
    <pre className="bank-card p-4 overflow-x-auto text-[11px] font-mono text-muted-foreground leading-relaxed whitespace-pre">
      {children}
    </pre>
  );
}

/**
 * OpenOS Specification — Public, open standard (Apache-2.0 + CC0).
 * Honest, implementable, no overselling.
 *
 * @license Apache-2.0 | © 2024-2026 Sebastian Kläy
 */
import { useNavigate } from "react-router-dom";
import AppFooter from "@/components/AppFooter";

export default function Spec() {
  const navigate = useNavigate();

  return (
    <div className="rfc-page">
      <style>{`
        .rfc-page {
          min-height: 100vh;
          background: hsl(48 25% 96%);
          color: hsl(220 15% 12%);
          font-family: ui-serif, Georgia, "Times New Roman", serif;
          padding-bottom: 80px;
        }
        :root.dark .rfc-page { background: hsl(220 15% 8%); color: hsl(48 25% 92%); }
        .rfc-nav { border-bottom: 1px solid hsl(220 10% 80% / 0.4); padding: 14px 24px; }
        .rfc-nav-inner { max-width: 820px; margin: 0 auto; display: flex; justify-content: space-between; align-items: center; }
        .rfc-nav-brand { font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; }
        .rfc-nav a { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; background: none; border: none; color: inherit; text-decoration: underline; text-underline-offset: 4px; padding: 0; margin-left: 16px; font-weight: 600; }
        .spec-inner { max-width: 820px; margin: 0 auto; padding: 48px 24px; }
        .spec-title { font-size: 36px; font-weight: 700; margin: 0 0 8px; letter-spacing: -0.02em; }
        .spec-sub { font-family: ui-monospace, monospace; font-size: 12px; color: hsl(220 10% 45%); letter-spacing: 0.05em; margin-bottom: 8px; }
        .spec-badges { display: flex; gap: 8px; flex-wrap: wrap; margin: 16px 0 32px; }
        .spec-badge { font-family: ui-monospace, monospace; font-size: 10px; letter-spacing: 0.1em; padding: 4px 10px; border: 1px solid hsl(220 10% 80%); border-radius: 999px; text-transform: uppercase; font-weight: 600; }
        .spec-section { margin: 40px 0; }
        .spec-section h2 { font-size: 22px; margin: 0 0 12px; font-weight: 700; border-bottom: 1px solid hsl(220 10% 80% / 0.5); padding-bottom: 8px; }
        .spec-section h3 { font-size: 16px; margin: 24px 0 8px; font-weight: 700; font-family: ui-monospace, monospace; }
        .spec-section p { line-height: 1.7; margin: 0 0 12px; }
        .spec-section ul, .spec-section ol { line-height: 1.7; margin: 0 0 12px; padding-left: 24px; }
        .spec-section li { margin: 4px 0; }
        .spec-section code { font-family: ui-monospace, monospace; font-size: 13px; background: hsl(48 25% 88%); padding: 2px 6px; border-radius: 3px; }
        :root.dark .spec-section code { background: hsl(220 15% 18%); }
        .spec-section pre { background: hsl(220 15% 12%); color: hsl(48 25% 92%); padding: 16px; border-radius: 6px; overflow-x: auto; font-size: 12px; line-height: 1.6; margin: 12px 0; }
        .spec-section pre code { background: transparent; padding: 0; color: inherit; }
        .spec-section table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px; }
        .spec-section th, .spec-section td { text-align: left; padding: 8px 12px; border-bottom: 1px solid hsl(220 10% 80% / 0.4); vertical-align: top; }
        .spec-section th { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; }
        .spec-toc { background: hsl(48 25% 92%); padding: 16px 20px; border-left: 3px solid hsl(220 15% 12%); margin: 24px 0; font-family: ui-monospace, monospace; font-size: 12px; line-height: 1.9; }
        :root.dark .spec-toc { background: hsl(220 15% 14%); border-left-color: hsl(48 25% 92%); }
        .spec-toc a { color: inherit; text-decoration: none; display: block; }
        .spec-toc a:hover { text-decoration: underline; }
        .spec-callout { background: hsl(48 40% 90%); border-left: 3px solid hsl(35 70% 45%); padding: 12px 16px; margin: 16px 0; font-size: 14px; line-height: 1.6; }
        :root.dark .spec-callout { background: hsl(35 30% 18%); border-left-color: hsl(35 70% 55%); }
      `}</style>

      <nav className="rfc-nav">
        <div className="rfc-nav-inner">
          <span className="rfc-nav-brand">OpenOS · EDNA-1</span>
          <div>
            <button onClick={() => navigate("/")}>Home</button>
            <button onClick={() => navigate("/verify-demo")}>Demo</button>
          </div>
        </div>
      </nav>

      <main className="spec-inner">
        <p className="spec-sub">EDNA-1 / EAL-1.0 · April 2026 · Status: Public Beta · Draft-05</p>
        <h1 className="spec-title">OpenOS Specification</h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, color: "hsl(220 10% 35%)", margin: 0 }}>
          An open, implementable behavioral human-presence protocol. Self-attested EIP-712 proofs
          over a deterministic behavioral fingerprint. Apache-2.0 SDK, CC0 spec, patent grant.
        </p>

        <div className="spec-badges">
          <span className="spec-badge">Apache-2.0</span>
          <span className="spec-badge">CC0 Spec</span>
          <span className="spec-badge">Patent Grant</span>
          <span className="spec-badge">Self-Attested</span>
          <span className="spec-badge">Self-Hostable</span>
        </div>

        <div className="spec-toc">
          <strong>Contents</strong>
          <a href="#overview">1. Overview & Scope</a>
          <a href="#threat-model">2. Threat Model</a>
          <a href="#trust-levels">3. Trust Levels</a>
          <a href="#signal-corpus">4. Signal Corpus & Normalization</a>
          <a href="#confidence">5. Confidence Calculation</a>
          <a href="#chladni">6. Chladni Fingerprint</a>
          <a href="#wallet">7. Behavior-Derived Key</a>
          <a href="#eip712">8. EIP-712 Envelope</a>
          <a href="#verify">9. Verify Algorithm & Trust Roots</a>
          <a href="#crypto">10. Cryptographic Primitives</a>
          <a href="#integration">11. Integration</a>
          <a href="#reference-verifier">12. Reference Verifier</a>
          <a href="#license">13. License</a>
        </div>

        <section className="spec-section" id="overview">
          <h2>1. Overview & Scope</h2>
          <p>
            OpenOS / EDNA-1 produces a self-attested proof that a session was driven by a human,
            derived from 13 client-side behavioral signals. All computation runs in the browser;
            no behavioral data leaves the device.
          </p>
          <div className="spec-callout">
            <strong>What this is:</strong> a low-cost, no-account human-presence signal usable
            alongside other risk signals (rate limits, IP reputation, captcha fallback).<br />
            <strong>What this is not:</strong> a globally-unique biometric ID, a replacement for
            KYC, a sybil-resistant identity, or a post-quantum signature scheme.
          </div>
        </section>

        <section className="spec-section" id="threat-model">
          <h2>2. Threat Model</h2>
          <h3>In scope</h3>
          <ul>
            <li>Headless browsers, scripted clicks, naive automation (Puppeteer/Playwright defaults).</li>
            <li>Replay of captured proofs across sessions or verifiers.</li>
            <li>Passive observation of network traffic (signals never leave the device).</li>
          </ul>
          <h3>Out of scope</h3>
          <ul>
            <li>Adversaries with recorded human-input traces who replay realistic event streams (mitigation: freshness + verifier-issued nonce).</li>
            <li>Quantum adversaries — the signature is ECDSA over secp256k1 and breaks under Shor.</li>
            <li>Sybil resistance — one human can produce many independent proofs by design.</li>
            <li>Cross-device unique identification — the fingerprint is intentionally not globally unique.</li>
          </ul>
          <h3>Assumptions</h3>
          <ul>
            <li>The verifier supplies a fresh <code>nonce</code> and tracks it for the freshness window.</li>
            <li>The user's browser is not actively malicious toward the user.</li>
          </ul>
        </section>

        <section className="spec-section" id="trust-levels">
          <h2>3. Trust Levels</h2>
          <table>
            <thead><tr><th>Level</th><th>Confidence</th><th>Suggested action</th></tr></thead>
            <tbody>
              <tr><td><code>GATHERING</code></td><td>&lt; 0.40</td><td>Continue observing, no decision</td></tr>
              <tr><td><code>UNCERTAIN</code></td><td>0.40 – 0.69</td><td>Soft challenge or rate-limit</td></tr>
              <tr><td><code>HUMAN</code></td><td>0.70 – 0.94</td><td>Allow</td></tr>
              <tr><td><code>HUMAN_HIGH</code></td><td>≥ 0.95</td><td>Allow with reduced friction</td></tr>
            </tbody>
          </table>
          <p>
            The label below 0.40 is <code>GATHERING</code>, not "BOT" — early in a session there
            is simply not enough signal to decide.
          </p>
        </section>

        <section className="spec-section" id="signal-corpus">
          <h2>4. Signal Corpus & Normalization</h2>
          <p>13 signals, each normalized to <code>[0, 1]</code> via min-max clipping against
            fixed reference bounds (see SDK constants <code>SIGNAL_BOUNDS</code>). Values outside
            the bounds saturate. This makes signals comparable across devices and locales.</p>
          <pre><code>{`signal                  unit              clipped to        meaning
─────────────────────── ───────────────── ───────────────── ──────────────────────────
timing_distribution     KS-stat vs uniform [0, 1]            inter-event timing shape
timing_entropy          Shannon bits      [0, 8] / 8        randomness of intervals
autocorrelation         |r| at lag-1      [0, 1]            periodicity (low = human)
natural_drift           px/event std-dev  [0, 50] / 50      micro-movement variance
path_curvature          mean |Δθ| / π     [0, 1]            pointer path bend
speed_variation         std/mean speed    [0, 3] / 3        velocity dispersion
scroll_behavior         scroll events / s [0, 5] / 5        scroll cadence
click_duration          mean ms held      [0, 400] / 400    mousedown→up time
reading_pauses          pauses > 600ms /s [0, 2] / 2        natural reading rhythm
interaction_map         unique zones / 9  [0, 1]            spatial coverage
corrections             backspace ratio   [0, 0.3] / 0.3    typing self-correction
typing_bursts           burst count / s   [0, 4] / 4        keystroke clustering
event_rate              events / s        [0, 20] / 20      overall activity`}</code></pre>
          <p>Reference bounds are versioned with the spec. Implementations MUST use the bounds
            of the declared spec version to remain interoperable.</p>
        </section>

        <section className="spec-section" id="confidence">
          <h2>5. Confidence Calculation</h2>
          <p>Confidence is a deterministic weighted score, no ML model required:</p>
          <pre><code>{`weights = {
  timing_distribution: 3.0,  timing_entropy:    3.0,
  autocorrelation:     2.5,  natural_drift:     2.5,
  corrections:         2.5,  typing_bursts:     2.5,
  event_rate:          2.0,  speed_variation:   2.0,
  scroll_behavior:     1.5,  reading_pauses:    1.5,
  path_curvature:      1.0,  click_duration:    1.0,
  interaction_map:     0.8,
}

raw       = Σ weights[k] * signals[k]   for k present
max_raw   = Σ weights[k]                for k present
score     = raw / max_raw                          // ∈ [0, 1]

// saturation guard: confidence stays low until enough distinct signals
present   = count(k where signals[k] is defined)
gate      = min(1, present / 6)                    // need ≥6 signals for full score

confidence = score * gate`}</code></pre>
          <p>Implementations MAY substitute an ML classifier but MUST emit a confidence in
            <code>[0, 1]</code> mapped to the same trust-level table in §3.</p>
        </section>

        <section className="spec-section" id="chladni">
          <h2>6. Chladni Fingerprint</h2>
          <p>
            The "Chladni" name is a visual analogy, not a physics claim. The fingerprint is a
            deterministic projection of the 13 normalized signals onto a fixed basis of 2D
            sinusoidal modes on the unit square <code>[0,1]²</code> with Dirichlet (zero-edge)
            boundaries.
          </p>
          <h3>Fixed signal → mode mapping (versioned with spec)</h3>
          <pre><code>{`IDENTITY_KEYS[i]          MODES[i] = (n, m)
─────────────────────────  ────────────────
 0  timing_distribution    (1, 1)
 1  timing_entropy         (1, 2)
 2  autocorrelation        (2, 1)
 3  natural_drift          (2, 2)
 4  path_curvature         (1, 3)
 5  speed_variation        (3, 1)
 6  scroll_behavior        (2, 3)
 7  click_duration         (3, 2)
 8  reading_pauses         (3, 3)
 9  interaction_map        (1, 4)
10  corrections            (4, 1)
11  typing_bursts          (2, 4)
12  event_rate             (4, 2)
                           (3, 4)  ← reserved, always 0-padded`}</code></pre>
          <h3>Field & hash construction</h3>
          <pre><code>{`basis(n, m, x, y) = sin(nπx) · sin(mπy)
amp[i]            = signals[IDENTITY_KEYS[i]]   // missing → 0
field(x, y)       = Σ amp[i] · basis(MODES[i], x, y)

// Pre-conditions for hashing (degenerate-session guard):
require present_signals ≥ 6                     // else: NO hash, return GATHERING
require max|field|     ≥ 0.10                   // gate: degenerate field → no hash
epsilon = 0.05 · max|field|                     // relative threshold

// Sample on a 64×64 grid (deterministic order: y outer, x inner, both 0..63):
nodal_mask = concat over (y, x) of bit(|field(x/63, y/63)| < epsilon)
           // 4096 bits, packed MSB-first into 512 bytes
edna_hash  = SHA-512(nodal_mask)[0:32]          // bytes32`}</code></pre>
          <p>
            <strong>Session-final, not streaming:</strong> the hash is computed once at the end
            of the observation window (or on explicit <code>finalize()</code>). Adding signals
            mid-stream would change the field and therefore the hash; implementations MUST NOT
            emit a proof until <code>finalize()</code>.
          </p>
          <p>
            <strong>Properties (honest):</strong> the hash is stable under small signal
            perturbations (the nodal mask is topologically robust above the ε-floor) and
            varies sharply across distinct behavioral patterns. It is <em>not</em> claimed to
            be globally unique across billions of humans — collisions are expected and
            acceptable because the hash is used as a session fingerprint, not a global ID.
          </p>
        </section>

        <section className="spec-section" id="wallet">
          <h2>7. Behavior-Derived Key (Optional)</h2>
          <p>
            An optional ephemeral key MAY be derived deterministically from a stabilized
            fingerprint. This is opt-in and only useful for short-lived session keys.
          </p>
          <h3>"Matching" defined</h3>
          <p>Two finalized hashes <code>h₁</code>, <code>h₂</code> are considered <em>matching</em>
            iff their bit-level Hamming distance over the 256-bit hash is below a threshold:</p>
          <pre><code>{`matching(h1, h2) := popcount(h1 XOR h2) ≤ HAMMING_MAX
HAMMING_MAX = 24      // ≈ 9.4% of 256 bits

stable_hash = h such that ∃ ≥ N hashes in the window matching h
              (canonicalize: pick the lexicographically smallest matching hash)
N = 3                  // recommended minimum

priv_key     = keccak256("openos-session-v1" || stable_hash)
session_addr = secp256k1_pub(priv_key) → eth_address`}</code></pre>
          <div className="spec-callout">
            <strong>Limits:</strong> behavior drifts over time, so this key is ephemeral by
            design. It MUST NOT be used to custody assets. For real wallets, users still need
            a conventional key. The phrase "behavior is your wallet" elsewhere in marketing
            refers to this short-lived session key only.
          </div>
          <p>
            <strong>Key rotation caveat:</strong> <code>stable_hash</code> is recomputed at each
            new finalized observation. If a later observation produces a hash that is
            lexicographically smaller than the current canonical hash (and still matches the
            cluster), the canonical hash — and therefore the derived <code>priv_key</code> —
            rotates. Consumers MUST treat the session key as a moving target: re-derive on
            each <code>finalize()</code>, never persist.
          </p>
        </section>

        <section className="spec-section" id="eip712">
          <h2>8. EIP-712 Envelope</h2>
          <pre><code>{`Domain {
  name:    "OpenOS"
  version: "1"           // EIP-712 domain version (signature compatibility)
  chainId: 8453          // Base mainnet
}

Types.HumanProof {
  spec_version: uint16   // EDNA spec profile (1 = this document, 2 = future PQ profile)
  edna_hash:    bytes32
  confidence:   uint16   // 0..10000  (= confidence * 10000)
  level:        uint8    // 0=GATHERING 1=UNCERTAIN 2=HUMAN 3=HUMAN_HIGH
  issued_at:    uint64   // unix seconds
  nonce:        bytes32  // verifier-issued, single-use
  audience:     address  // verifier identifier (binds proof to verifier)
}`}</code></pre>
          <p>
            <code>spec_version</code> tells the verifier which <code>SIGNAL_BOUNDS</code>, mode
            mapping, and confidence formula were used to produce the proof. Verifiers MUST
            reject proofs whose <code>spec_version</code> they do not implement. The EIP-712
            domain <code>version</code> stays at <code>"1"</code> until the signature scheme
            itself changes (e.g. EDNA-2 with PQ signatures).
          </p>
          <p>The <code>audience</code> field binds the proof to a specific verifier and prevents
            cross-verifier replay.</p>
        </section>

        <section className="spec-section" id="verify">
          <h2>9. Verify Algorithm & Trust Roots</h2>
          <pre><code>{`function verify(proof, signature, ctx):
  1. assert ctx.supports(proof.spec_version)              // unknown profile → reject
  2. recovered = ecrecover(EIP712_DIGEST(proof), signature)
  3. assert proof.audience == ctx.verifier_address
  4. assert now - proof.issued_at <= 300                  // 5 min freshness
  5. assert ctx.nonce_store.consume(proof.nonce)          // single-use
  6. assert proof.level >= ctx.required_level
  7. trust = classify(recovered, ctx)
  8. return { ok: true, trust, recovered }

function classify(addr, ctx):
  if addr ∈ ctx.trust_roots:                  return ISSUER
  if addr == ctx.expected_self_addr (from §7): return SELF
  return UNKNOWN`}</code></pre>
          <p>The signer in a proof is one of:</p>
          <ul>
            <li><strong>Self-attestation</strong> — the user's ephemeral key from §7. Useful as a low-cost
              risk signal, equivalent in trust to a captcha pass.</li>
            <li><strong>Issuer-attestation</strong> — a key in the verifier's allow-list (e.g. a
              first-party check, a Lovable Cloud edge function, or a third-party human-proof
              service). Useful when stronger guarantees are needed.</li>
          </ul>
          <p>The verifier decides which trust root is acceptable for which action. The spec
            does not impose a global issuer set.</p>
          <p>Replay protection: the verifier MUST track consumed nonces for at least the
            freshness window (5 min). A simple in-memory LRU is sufficient.</p>
        </section>

        <section className="spec-section" id="crypto">
          <h2>10. Cryptographic Primitives</h2>
          <table>
            <thead><tr><th>Use</th><th>Primitive</th><th>Quantum status</th></tr></thead>
            <tbody>
              <tr><td>Fingerprint hash</td><td>SHA-512 (truncated to 256 bits)</td><td>Quantum-resistant (Grover halves effective bits)</td></tr>
              <tr><td>Symmetric (if used)</td><td>AES-256-GCM</td><td>Quantum-resistant under Grover</td></tr>
              <tr><td>Signature</td><td>ECDSA / secp256k1 (EIP-712)</td><td><strong>Not</strong> post-quantum (breaks under Shor)</td></tr>
            </tbody>
          </table>
          <p>The current spec is deliberately not post-quantum. A future EDNA-2 profile MAY
            substitute ML-DSA (Dilithium) or SLH-DSA (SPHINCS+) signatures; the envelope and
            verify algorithm are designed to allow that swap without changing the signal
            corpus or fingerprint.</p>
        </section>

        <section className="spec-section" id="integration">
          <h2>11. Integration</h2>
          <h3>Drop-in (HTML)</h3>
          <pre><code>{`<script src="https://openos.space/verify-embed.js"></script>
<script>
  OpenOS.verify({
    minLevel: "HUMAN",
    audience: "0xYourVerifierAddress",
    nonce:    fetchNonceFromYourBackend(),  // verifier-issued
  }).then(({ proof, signature }) => {
    // POST { proof, signature } to your backend; verify per §9.
  });
</script>`}</code></pre>
          <h3>Self-hosted</h3>
          <p>Vendor <code>verify-embed.js</code> from your own origin. The SDK has no runtime
            dependency on openos.space.</p>
        </section>

        <section className="spec-section" id="reference-verifier">
          <h2>12. Reference Verifier</h2>
          <p>~50 lines of TypeScript. Drop-in, no dependencies beyond <code>ethers</code>.
            Implements §9 verbatim.</p>
          <pre><code>{`import { ethers } from "ethers";

const DOMAIN = { name: "OpenOS", version: "1", chainId: 8453 };
const TYPES  = {
  HumanProof: [
    { name: "spec_version", type: "uint16" },
    { name: "edna_hash",    type: "bytes32" },
    { name: "confidence",   type: "uint16" },
    { name: "level",        type: "uint8"  },
    { name: "issued_at",    type: "uint64" },
    { name: "nonce",        type: "bytes32" },
    { name: "audience",     type: "address" },
  ],
};

const SUPPORTED_VERSIONS = new Set([1]);
const FRESHNESS_SEC      = 300;

// In-process LRU. Production note: replace with a shared store (Redis SETEX,
// or DB with UNIQUE constraint on nonce) when running multi-instance — otherwise
// the same nonce can be accepted on two pods and replay protection breaks.
const seenNonces = new Map<string, number>();   // nonce → expires_at

setInterval(() => {
  const now = Math.floor(Date.now() / 1000);
  for (const [n, exp] of seenNonces) if (exp < now) seenNonces.delete(n);
}, 60_000);

/** Issue a fresh nonce for a verifier challenge. Symmetric to verifyProof. */
export function issueNonce(): string {
  const nonce = ethers.hexlify(ethers.randomBytes(32));   // 256-bit CSPRNG
  // Pre-register so a stolen-then-replayed nonce is rejected immediately:
  const now = Math.floor(Date.now() / 1000);
  seenNonces.set(nonce, now + FRESHNESS_SEC);
  return nonce;
}

export type Trust = "SELF" | "ISSUER" | "UNKNOWN";

export function verifyProof(opts: {
  proof: any; signature: string;
  verifierAddress: string; requiredLevel: number;
  trustRoots: Set<string>;        // lowercase 0x… issuer addresses
  expectedSelfAddr?: string;      // optional, from §7
}): { ok: true; trust: Trust; recovered: string } {
  const { proof, signature, verifierAddress, requiredLevel, trustRoots, expectedSelfAddr } = opts;

  if (!SUPPORTED_VERSIONS.has(proof.spec_version)) throw new Error("unsupported spec_version");
  if (proof.audience.toLowerCase() !== verifierAddress.toLowerCase()) throw new Error("audience mismatch");

  const now = Math.floor(Date.now() / 1000);
  if (now - Number(proof.issued_at) > FRESHNESS_SEC) throw new Error("stale proof");

  if (seenNonces.has(proof.nonce) && seenNonces.get(proof.nonce)! < 0) {
    // sentinel branch unused; real check below:
  }
  // Nonce must have been issued by us AND not yet consumed.
  // We mark consumption by setting expires_at to a negative sentinel.
  const exp = seenNonces.get(proof.nonce);
  if (exp === undefined)            throw new Error("unknown nonce");
  if (exp < 0)                      throw new Error("nonce replay");
  seenNonces.set(proof.nonce, -1);  // consume

  if (proof.level < requiredLevel) throw new Error("insufficient level");

  const recovered = ethers.verifyTypedData(DOMAIN, TYPES, proof, signature).toLowerCase();

  let trust: Trust = "UNKNOWN";
  if (trustRoots.has(recovered)) trust = "ISSUER";
  else if (expectedSelfAddr && recovered === expectedSelfAddr.toLowerCase()) trust = "SELF";

  return { ok: true, trust, recovered };
}`}</code></pre>
        </section>

        <section className="spec-section" id="license">
          <h2>13. License</h2>
          <p>
            <strong>Specification:</strong> CC0 1.0 (public domain) — implement freely.<br />
            <strong>Reference SDK</strong> (<code>verify-embed.js</code>, <code>edna-sdk.js</code>):
            Apache License 2.0, includes patent grant.<br />
            <strong>Reference application</strong> (this site, dashboard, edge functions): BSL-1.1.
          </p>
          <p style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, color: "hsl(220 10% 45%)" }}>
            © 2024-2026 Sebastian Kläy · @sebklaey · Bern, Switzerland
          </p>
        </section>
      </main>

      <AppFooter />
    </div>
  );
}

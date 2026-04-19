/**
 * OpenOS Specification — Public, open standard (Apache-2.0 + CC0).
 * Modeled after JWT.io / OAuth.net / WebAuthn — single scrollable spec page.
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
        .spec-section code { font-family: ui-monospace, monospace; font-size: 13px; background: hsl(48 25% 88%); padding: 2px 6px; border-radius: 3px; }
        :root.dark .spec-section code { background: hsl(220 15% 18%); }
        .spec-section pre { background: hsl(220 15% 12%); color: hsl(48 25% 92%); padding: 16px; border-radius: 6px; overflow-x: auto; font-size: 12px; line-height: 1.6; margin: 12px 0; }
        .spec-section pre code { background: transparent; padding: 0; color: inherit; }
        .spec-section table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 14px; }
        .spec-section th, .spec-section td { text-align: left; padding: 8px 12px; border-bottom: 1px solid hsl(220 10% 80% / 0.4); }
        .spec-section th { font-family: ui-monospace, monospace; font-size: 11px; letter-spacing: 0.05em; text-transform: uppercase; }
        .spec-toc { background: hsl(48 25% 92%); padding: 16px 20px; border-left: 3px solid hsl(220 15% 12%); margin: 24px 0; font-family: ui-monospace, monospace; font-size: 12px; line-height: 1.9; }
        :root.dark .spec-toc { background: hsl(220 15% 14%); border-left-color: hsl(48 25% 92%); }
        .spec-toc a { color: inherit; text-decoration: none; display: block; }
        .spec-toc a:hover { text-decoration: underline; }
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
        <p className="spec-sub">EDNA-1 / EAL-1.0 · April 2026 · Status: Public Beta</p>
        <h1 className="spec-title">OpenOS Specification</h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, color: "hsl(220 10% 35%)", margin: 0 }}>
          The Open Standard for Behavioral Human Identity. Free forever. Patent grant included.
          Any platform may implement — no API call to OpenOS required.
        </p>

        <div className="spec-badges">
          <span className="spec-badge">Apache-2.0</span>
          <span className="spec-badge">CC0 Spec</span>
          <span className="spec-badge">Patent Grant</span>
          <span className="spec-badge">No Vendor Lock-in</span>
          <span className="spec-badge">Self-Hostable</span>
        </div>

        <div className="spec-toc">
          <strong>Contents</strong>
          <a href="#overview">1. Overview</a>
          <a href="#trust-levels">2. Trust Levels</a>
          <a href="#signal-corpus">3. Signal Corpus</a>
          <a href="#chladni">4. Chladni Mapping</a>
          <a href="#eip712">5. EIP-712 Envelope</a>
          <a href="#verify">6. Verify Algorithm</a>
          <a href="#integration">7. Integration</a>
          <a href="#license">8. License</a>
        </div>

        <section className="spec-section" id="overview">
          <h2>1. Overview</h2>
          <p>
            OpenOS / EDNA-1 is a behavioral human-presence protocol. It produces a deterministic
            <code>edna_hash</code> from 13 client-side signals and binds it via EIP-712 signature.
            All computation happens in the browser — no behavioral data ever leaves the device.
          </p>
          <p>
            A platform integrates by embedding <code>verify-embed.js</code> (Apache-2.0) or by
            implementing this specification directly. There is no required API call to openos.space.
          </p>
        </section>

        <section className="spec-section" id="trust-levels">
          <h2>2. Trust Levels</h2>
          <table>
            <thead><tr><th>Level</th><th>Confidence</th><th>Use Case</th></tr></thead>
            <tbody>
              <tr><td><code>BOT</code></td><td>&lt; 0.40</td><td>Reject</td></tr>
              <tr><td><code>UNCERTAIN</code></td><td>0.40 – 0.69</td><td>Soft challenge</td></tr>
              <tr><td><code>HUMAN</code></td><td>0.70 – 0.94</td><td>Allow</td></tr>
              <tr><td><code>HUMAN_VERIFIED</code></td><td>≥ 0.95</td><td>Allow + persistent identity</td></tr>
            </tbody>
          </table>
        </section>

        <section className="spec-section" id="signal-corpus">
          <h2>3. Signal Corpus</h2>
          <p>13 normalized [0..1] dimensions:</p>
          <pre><code>{`timing_distribution   timing_entropy        autocorrelation
natural_drift         path_curvature        speed_variation
scroll_behavior       click_duration        reading_pauses
interaction_map       corrections           typing_bursts
event_rate`}</code></pre>
        </section>

        <section className="spec-section" id="chladni">
          <h2>4. Chladni Mapping</h2>
          <p>
            Signals are projected onto the eigenmodes of a vibrating plate (Chladni 1787).
            The resulting nodal geometry is hashed via SHA-512 to produce <code>edna_hash</code>.
            This makes the fingerprint resistant to small behavioral variations while still unique per human.
          </p>
        </section>

        <section className="spec-section" id="eip712">
          <h2>5. EIP-712 Envelope</h2>
          <pre><code>{`Domain {
  name:    "OpenOS"
  version: "1"
  chainId: 8453   // Base mainnet
}

Types.HumanProof {
  edna_hash:  bytes32
  confidence: uint16   // 0..10000
  level:      uint8    // 0=BOT 1=UNCERTAIN 2=HUMAN 3=HUMAN_VERIFIED
  issued_at:  uint64
  nonce:      bytes32
}`}</code></pre>
        </section>

        <section className="spec-section" id="verify">
          <h2>6. Verify Algorithm</h2>
          <pre><code>{`function verify(proof, signature):
  1. recovered = ecrecover(EIP712_DIGEST(proof), signature)
  2. assert recovered == proof.signer
  3. assert now - proof.issued_at <= 300   // 5 min freshness
  4. assert proof.level >= required_level
  5. return OK`}</code></pre>
          <p>
            Verification is purely cryptographic and runs offline. No network round-trip required.
          </p>
        </section>

        <section className="spec-section" id="integration">
          <h2>7. Integration</h2>
          <h3>Drop-in (HTML)</h3>
          <pre><code>{`<script src="https://openos.space/verify-embed.js"></script>
<script>
  OpenOS.verify({ minLevel: "HUMAN" }).then(proof => {
    console.log(proof.edna_hash, proof.confidence);
  });
</script>`}</code></pre>
          <h3>Self-hosted</h3>
          <p>
            Vendor <code>verify-embed.js</code> from your own origin. The SDK has no runtime
            dependency on openos.space.
          </p>
        </section>

        <section className="spec-section" id="license">
          <h2>8. License</h2>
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

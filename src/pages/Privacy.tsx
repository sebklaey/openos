import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";

export default function Privacy() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b sticky top-0 z-50 backdrop-blur-xl border-border bg-background/85">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <button onClick={() => navigate("/")} className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            }}>
              <span className="text-xs font-bold" style={{ color: "hsl(var(--bloom-dark))" }}>◈</span>
            </div>
            <span className="font-orbitron text-sm font-bold tracking-wider">
              OPEN<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
            </span>
          </button>
          <div className="flex items-center gap-2">
            <button onClick={() => navigate("/stats")} className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">Stats</button>
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <article className="max-w-4xl mx-auto px-6 py-16 prose prose-sm dark:prose-invert font-mono">
        <h1 className="font-orbitron text-2xl font-bold mb-2 text-foreground">Privacy Notice</h1>
        <p className="text-muted-foreground text-xs mb-8">Last updated: April 8, 2026</p>

        <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground mt-8">1. Who We Are</h2>
          <p>
            OpenOS is operated by <strong className="text-foreground">Sebastian Kläy — SEBKLAEY mint hash</strong>, a freelance artist and technologist based in Bern, Switzerland ("we", "us", "our"). We are the data controller for personal data processed through our services.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">2. What Data We Collect</h2>
          <p>We collect the following categories of personal data:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-foreground">Account & Contact Data:</strong> Name, email address, company name (when provided via contact forms or checkout).</li>
            <li><strong className="text-foreground">Behavioral Biometric Data (E-DNA):</strong> Anonymized behavioral interaction patterns (mouse movements, typing cadence, scroll behavior) used solely for identity verification. These patterns are processed locally on your device and stored as cryptographic hashes — we never store raw biometric data.</li>
            <li><strong className="text-foreground">Device Identifiers:</strong> Hardware-derived fingerprint hash (generated locally, non-reversible) used to recognize returning users.</li>
            <li><strong className="text-foreground">Usage & Telemetry:</strong> API call volumes, verification results, session metadata, and service performance metrics.</li>
            <li><strong className="text-foreground">Technical Data:</strong> IP address, browser type, operating system, referring URL.</li>
            <li><strong className="text-foreground">Support & Communication:</strong> Messages sent via contact forms or email.</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">3. How We Use Your Data</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-foreground">Service delivery:</strong> To provide identity verification via our API, process E-DNA patterns, and manage your account.</li>
            <li><strong className="text-foreground">Security & fraud prevention:</strong> To detect bots, prevent abuse, and maintain the integrity of our verification system.</li>
            <li><strong className="text-foreground">Product improvement:</strong> To analyze usage patterns (in aggregate) and improve our verification accuracy and service reliability.</li>
            <li><strong className="text-foreground">Customer support:</strong> To respond to your inquiries and provide technical assistance.</li>
            <li><strong className="text-foreground">Legal compliance:</strong> To meet legal obligations, respond to lawful requests, and protect our rights.</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">4. Legal Basis for Processing</h2>
          <p>We process your data on the following legal grounds:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-foreground">Contract performance:</strong> Processing necessary to provide the services you have purchased or requested.</li>
            <li><strong className="text-foreground">Legitimate interests:</strong> Security, fraud prevention, service improvement, and analytics — where these interests are not overridden by your rights.</li>
            <li><strong className="text-foreground">Legal obligation:</strong> Where we are required to process data by applicable law.</li>
            <li><strong className="text-foreground">Consent:</strong> For optional marketing communications, which you may withdraw at any time.</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">5. Data Sharing</h2>
          <p>We share personal data only with the following categories of recipients:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li><strong className="text-foreground">Paddle.com:</strong> Our Merchant of Record for the sale of our products, subscription management, payments processing, tax compliance, and invoicing. Paddle processes payment data independently as a data controller.</li>
            <li><strong className="text-foreground">Infrastructure providers:</strong> Hosting (cloud providers), analytics, and monitoring services that process data on our behalf under data processing agreements.</li>
            <li><strong className="text-foreground">Professional advisers:</strong> Legal and accounting professionals, subject to professional confidentiality obligations.</li>
            <li><strong className="text-foreground">Authorities:</strong> Law enforcement or regulatory bodies where required by applicable law.</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">6. International Data Transfers</h2>
          <p>
            Our primary infrastructure is located in the European Economic Area. Where data is transferred outside the EEA or Switzerland, we ensure appropriate safeguards are in place, including Standard Contractual Clauses (SCCs) or adequacy decisions by the European Commission.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">7. Data Retention</h2>
          <p>
            We retain personal data only for as long as necessary to fulfill the purposes described in this notice. API usage logs are retained for 12 months. Account data is retained for the duration of the business relationship and deleted or anonymized within 90 days of account closure. E-DNA hashes are device-local and not stored on our servers.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">8. Your Rights</h2>
          <p>Under applicable data protection law (including GDPR and Swiss FADP), you have the right to:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Access your personal data and receive a copy</li>
            <li>Rectify inaccurate or incomplete data</li>
            <li>Request erasure of your data ("right to be forgotten")</li>
            <li>Restrict processing in certain circumstances</li>
            <li>Data portability — receive your data in a structured, machine-readable format</li>
            <li>Object to processing based on legitimate interests</li>
            <li>Withdraw consent at any time (without affecting prior processing)</li>
            <li>Lodge a complaint with a supervisory authority (FDPIC in Switzerland or your local DPA)</li>
          </ul>
          <p>
            To exercise any of these rights, contact us at <strong className="text-foreground">privacy@openos.id</strong>. We will respond within one month.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">9. Security</h2>
          <p>
            We implement appropriate technical and organizational measures to protect your personal data, including: encryption in transit (TLS 1.3) and at rest (AES-256), cryptographic hashing of sensitive identifiers (SHA-512), access controls, regular security reviews, and infrastructure monitoring.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">10. Cookies</h2>
          <p>
            We use essential cookies only — required for the service to function (session management, security tokens). We do not use advertising or third-party tracking cookies. No cookie consent banner is required as we only use strictly necessary cookies.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">11. Changes to This Notice</h2>
          <p>
            We may update this privacy notice from time to time. Material changes will be communicated via our website. The "Last updated" date at the top reflects the latest revision.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">12. Contact</h2>
          <p>
            Sebastian Kläy — SEBKLAEY mint hash<br />
            Bern, Switzerland<br />
            Email: <strong className="text-foreground">privacy@openos.id</strong>
          </p>
        </section>
      </article>

      <AppFooter />
    </div>
  );
}

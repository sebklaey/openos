import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";

export default function Terms() {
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
        <h1 className="font-orbitron text-2xl font-bold mb-2 text-foreground">Terms & Conditions</h1>
        <p className="text-muted-foreground text-xs mb-8">Last updated: April 8, 2026</p>

        <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground mt-8">1. Parties & Acceptance</h2>
          <p>
            These Terms & Conditions ("Terms") govern your use of the OpenOS Human Identity Verification API and related services ("Service") operated by <strong className="text-foreground">Sebastian Kläy — SEBKLAEY mint hash</strong>, a freelance artist and technologist based in Bern, Switzerland ("we", "us", "our", "OpenOS").
          </p>
          <p>
            By accessing or using the Service, purchasing a plan, or integrating the API, you agree to be bound by these Terms. If you are using the Service on behalf of an organization, you represent and warrant that you have the authority to bind that organization to these Terms.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">2. Service Description</h2>
          <p>
            OpenOS provides an enterprise-grade human identity verification API powered by E-DNA behavioral biometrics. The Service includes: API endpoints for identity verification, SDK libraries, documentation, sandbox testing environments, and related developer tools.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">3. Prepaid Plans & Payment</h2>
          <p>
            All plans are <strong className="text-foreground">prepaid in full</strong> for the selected term (1 month or 12 months). This is a one-time prepayment — not a recurring subscription. There is no automatic renewal. At the end of your prepaid term, you may choose to purchase a new term.
          </p>
          <p>
            Our order process is conducted by our online reseller <strong className="text-foreground">Paddle.com</strong>. Paddle.com is the Merchant of Record for all our orders. Paddle provides all customer service inquiries and handles returns. For payment terms, billing, tax, and cancellation mechanics, please refer to{" "}
            <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              Paddle's Buyer Terms
            </a>.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">4. Refund Policy</h2>
          <p>
            We offer a <strong className="text-foreground">30-day money-back guarantee</strong> on all plans. If you are not satisfied with the Service, you may request a full refund within 30 days of your purchase date. Refunds are processed by Paddle. To request a refund, visit{" "}
            <a href="https://paddle.net" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              paddle.net
            </a>{" "}
            or contact our support team. See our{" "}
            <a href="/refund" className="text-primary hover:underline">Refund Policy</a> for full details.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">5. License & Access</h2>
          <p>
            Subject to payment of the applicable fees and compliance with these Terms, we grant you a limited, non-exclusive, non-transferable, revocable right to access and use the Service within the scope of your purchased plan. This license is for your internal business purposes only.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">6. Restrictions</h2>
          <p>You shall not:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>Reverse engineer, decompile, or disassemble any part of the Service</li>
            <li>Resell, sublicense, or redistribute the Service or API access to third parties</li>
            <li>Circumvent any technical limitations, rate limits, or access controls</li>
            <li>Use the Service for any unlawful purpose, including fraud, spam, or harassment</li>
            <li>Attempt to compromise the security or integrity of the Service</li>
            <li>Infringe upon any intellectual property rights</li>
            <li>Use automated tools to probe, scan, or test vulnerabilities without prior written consent</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">7. Intellectual Property</h2>
          <p>
            All intellectual property rights in the Service — including software, APIs, documentation, E-DNA algorithms, branding, and trademarks — are and remain the sole property of OpenOS / Sebastian Kläy. Nothing in these Terms transfers any IP rights to you beyond the limited license granted above.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">8. Account Credentials</h2>
          <p>
            You are responsible for maintaining the confidentiality of your API keys and account credentials. You are liable for all activity that occurs under your account. You must notify us immediately of any unauthorized access or security breach.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">9. Accuracy of Information</h2>
          <p>
            You agree to provide accurate and complete information when registering, purchasing a plan, or contacting us, and to keep this information updated.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">10. Service Availability</h2>
          <p>
            While we strive for high availability (as specified in your plan's SLA), the Service is provided on an "as is" and "as available" basis. We do not guarantee uninterrupted or error-free operation. Scheduled maintenance windows will be communicated in advance.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">11. Warranties Disclaimer</h2>
          <p>
            To the fullest extent permitted by law, we disclaim all implied warranties, including warranties of merchantability, fitness for a particular purpose, and non-infringement. The Service is provided without warranty of any kind, express or implied.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">12. Limitation of Liability</h2>
          <p>
            Our aggregate liability for any claims arising from or related to these Terms or the Service shall not exceed the total fees you paid to us in the 12 months preceding the claim. In no event shall we be liable for indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or goodwill.
          </p>
          <p>
            Nothing in these Terms excludes or limits liability for fraud, death, or personal injury caused by negligence, or any liability that cannot be excluded by applicable law.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">13. Indemnification</h2>
          <p>
            You agree to indemnify, defend, and hold harmless OpenOS from any claims, damages, losses, or expenses arising from: (a) your use of the Service, (b) your violation of these Terms, (c) your violation of any third-party rights, or (d) any content you submit through the Service.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">14. Suspension & Termination</h2>
          <p>We may suspend or terminate your access to the Service if:</p>
          <ul className="list-disc pl-5 space-y-1">
            <li>You materially breach these Terms and fail to remedy within 14 days of notice</li>
            <li>You fail to make required payments</li>
            <li>Your use poses a security or fraud risk to the Service or other users</li>
            <li>You engage in repeated or serious policy violations</li>
          </ul>
          <p>
            Upon termination, your API access will be revoked. You may export your data within 30 days of termination, after which it will be deleted.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">15. Force Majeure</h2>
          <p>
            Neither party shall be liable for delays or failures in performance resulting from events beyond reasonable control, including natural disasters, war, terrorism, pandemics, government actions, or infrastructure failures.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">16. Assignment</h2>
          <p>
            You may not assign or transfer your rights under these Terms without our prior written consent. We may assign our rights in connection with a merger, acquisition, or sale of assets.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">17. Governing Law & Disputes</h2>
          <p>
            These Terms are governed by the laws of Switzerland. Any disputes arising from these Terms shall be subject to the exclusive jurisdiction of the courts of Bern, Switzerland.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">18. Changes to These Terms</h2>
          <p>
            We may update these Terms from time to time. Material changes will be communicated via email or our website at least 30 days before they take effect. Continued use of the Service after the effective date constitutes acceptance of the revised Terms.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">19. Contact</h2>
          <p>
            Sebastian Kläy — SEBKLAEY mint hash<br />
            Bern, Switzerland<br />
            Email: <strong className="text-foreground">legal@openos.id</strong>
          </p>
        </section>
      </article>

      <AppFooter />
    </div>
  );
}

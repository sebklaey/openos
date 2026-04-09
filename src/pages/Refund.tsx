import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";

export default function Refund() {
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
        <h1 className="font-orbitron text-2xl font-bold mb-2 text-foreground">Refund Policy</h1>
        <p className="text-muted-foreground text-xs mb-8">Last updated: April 8, 2026</p>

        <section className="space-y-4 text-sm text-muted-foreground leading-relaxed">
          <h2 className="text-base font-bold text-foreground mt-8">30-Day Money-Back Guarantee</h2>
          <p>
            We want you to be confident in your purchase. All OpenOS API plans come with a <strong className="text-foreground">30-day money-back guarantee</strong>. If you are not satisfied with the Service for any reason, you may request a full refund within 30 days of your original purchase date.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">How to Request a Refund</h2>
          <p>
            Refunds are processed by our payment provider, Paddle. To request a refund:
          </p>
          <ul className="list-disc pl-5 space-y-1">
            <li>
              Visit{" "}
              <a href="https://paddle.net" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                paddle.net
              </a>{" "}
              and locate your transaction
            </li>
            <li>Or contact our support team at <strong className="text-foreground">support@openos.id</strong> with your order details</li>
          </ul>

          <h2 className="text-base font-bold text-foreground mt-8">Refund Timeline</h2>
          <p>
            Once approved, refunds are typically processed within 5–10 business days. The exact timeline depends on your payment method and financial institution.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">After the 30-Day Period</h2>
          <p>
            After the 30-day guarantee period, prepaid plans run for their full term (1 month or 12 months). We do not offer partial refunds for unused time after the guarantee period. At the end of your term, there is no automatic renewal — you choose whether to purchase a new term.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">Exceptions</h2>
          <p>
            In cases of significant service disruption or failure to meet the SLA commitments of your plan, we may issue refunds or service credits at our discretion, regardless of the 30-day window. Contact us at <strong className="text-foreground">support@openos.id</strong> to discuss.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">Merchant of Record</h2>
          <p>
            All payments are processed by Paddle.com, our Merchant of Record. Paddle handles all payment processing, invoicing, tax compliance, and refund execution. For payment-related questions, you may also contact Paddle directly via{" "}
            <a href="https://paddle.net" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              paddle.net
            </a>.
          </p>

          <h2 className="text-base font-bold text-foreground mt-8">Contact</h2>
          <p>
            Sebastian Kläy — SEBKLAEY mint hash<br />
            Bern, Switzerland<br />
            Email: <strong className="text-foreground">support@openos.id</strong>
          </p>
        </section>
      </article>

      <AppFooter />
    </div>
  );
}

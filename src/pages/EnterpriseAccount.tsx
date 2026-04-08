/**
 * Enterprise Account Dashboard — Secure subscription, usage, billing, API key.
 * 
 * SECURITY:
 * 1. User MUST have verified blockchain identity (Genesis complete)
 * 2. Payment is verified: balance check → transfer → post-transfer balance check
 * 3. API keys are HMAC-signed and tied to txHash + wallet
 * 4. Subscription data has tamper detection
 */
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Key, Shield, BarChart3, FileText, RefreshCw, Copy, Download,
  AlertTriangle, CheckCircle, XCircle, Lock, Fingerprint,
} from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import {
  getSubscription, activateSubscription, renewSubscription, cancelSubscription,
  getCurrentUsage, getAllUsage, getAllInvoices, getDaysRemaining, getUsagePercentage,
  recordVerification, PLANS, ENTERPRISE_PAYMENT_ADDRESS, isValidTxHash, getExpiryInfo,
  type Subscription, type PlanTier, type Invoice, type UsageRecord,
} from "@/lib/enterprise-billing";
import { generateInvoicePdf } from "@/lib/enterprise-invoice-pdf";
import { transferTokens } from "@/lib/wallet-actions";
import { getOnChainBalance } from "@/lib/mining-contract";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";

type AccountTab = "overview" | "usage" | "billing" | "api";

export default function EnterpriseAccount() {
  const navigate = useNavigate();
  const chain = useBlockchainIdentity();

  const [sub, setSub] = useState<Subscription | null>(null);
  const [usage, setUsage] = useState<UsageRecord | null>(null);
  const [allUsage, setAllUsage] = useState<UsageRecord[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tab, setTab] = useState<AccountTab>("overview");
  const [copied, setCopied] = useState(false);
  const [apiKeyCopied, setApiKeyCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  // Purchase flow
  const [showPurchase, setShowPurchase] = useState(false);
  const [selectedTier, setSelectedTier] = useState<PlanTier>("business");
  const [companyName, setCompanyName] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyVatId, setCompanyVatId] = useState("");
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");
  const [purchaseStep, setPurchaseStep] = useState<"form" | "verifying" | "paying" | "confirming">("form");

  // Renewal
  const [renewing, setRenewing] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    const s = await getSubscription();
    setSub(s);
    setUsage(getCurrentUsage());
    setAllUsage(getAllUsage());
    setInvoices(getAllInvoices());
    setLoading(false);
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const simulateUsage = () => {
    const success = Math.random() > 0.1;
    recordVerification(success);
    reload();
  };

  // ── SECURE PURCHASE FLOW ──
  const handlePurchase = async () => {
    // Input validation
    const name = companyName.trim();
    const email = companyEmail.trim();
    if (!name || name.length < 2 || name.length > 200) {
      setPurchaseError("Company name is required (2-200 characters).");
      return;
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      setPurchaseError("Valid company email is required.");
      return;
    }
    if (!chain.userWalletAddress) {
      setPurchaseError("⚠️ Identity not verified. Complete Genesis verification on the home page first.");
      return;
    }
    if (!chain.isHuman) {
      setPurchaseError("⚠️ You must complete the full identity verification (Genesis) before purchasing.");
      return;
    }

    setPurchasing(true);
    setPurchaseError("");
    const plan = PLANS[selectedTier];
    const requiredAmount = plan.hashMonthly;

    // STEP 1: Verify balance
    setPurchaseStep("verifying");
    const balanceBefore = await getOnChainBalance(chain.userWalletAddress);
    const balanceNum = parseFloat(balanceBefore) || 0;

    if (balanceNum < requiredAmount) {
      setPurchaseError(
        `Insufficient balance: ${balanceNum.toFixed(2)} HASH available, ${requiredAmount.toLocaleString()} HASH required. Mine more tokens first.`
      );
      setPurchasing(false);
      setPurchaseStep("form");
      return;
    }

    // STEP 2: Execute payment
    setPurchaseStep("paying");
    const result = await transferTokens(chain.userWalletAddress, ENTERPRISE_PAYMENT_ADDRESS, String(requiredAmount));

    if (!result.success) {
      setPurchaseError(`Payment failed: ${result.error || "Transaction rejected."}`);
      setPurchasing(false);
      setPurchaseStep("form");
      return;
    }

    // STEP 3: Verify txHash format
    if (!result.txHash || !isValidTxHash(result.txHash)) {
      setPurchaseError("Payment processed but invalid transaction receipt. Contact support.");
      setPurchasing(false);
      setPurchaseStep("form");
      return;
    }

    // STEP 4: Verify balance actually decreased
    setPurchaseStep("confirming");
    const balanceAfter = await getOnChainBalance(chain.userWalletAddress);
    const balanceAfterNum = parseFloat(balanceAfter) || 0;
    const deducted = balanceNum - balanceAfterNum;

    if (deducted < requiredAmount * 0.95) {
      setPurchaseError(
        `Payment verification failed: Expected ${requiredAmount} HASH deduction, only ${deducted.toFixed(2)} deducted. TX: ${result.txHash}. Contact support.`
      );
      setPurchasing(false);
      setPurchaseStep("form");
      return;
    }

    // STEP 5: Activate — all checks passed
    const newSub = await activateSubscription(
      selectedTier, name, email, result.txHash, chain.userWalletAddress,
      companyAddress.trim() || undefined,
      companyVatId.trim() || undefined,
    );

    if (!newSub) {
      setPurchaseError("Subscription activation failed despite successful payment. Contact support with TX: " + result.txHash);
      setPurchasing(false);
      setPurchaseStep("form");
      return;
    }

    setPurchasing(false);
    setPurchaseStep("form");
    setShowPurchase(false);
    await reload();
  };

  // ── SECURE RENEWAL ──
  const handleRenew = async () => {
    if (!sub || !chain.userWalletAddress) return;
    setRenewing(true);

    const plan = PLANS[sub.tier];

    // Verify balance
    const balance = await getOnChainBalance(chain.userWalletAddress);
    if ((parseFloat(balance) || 0) < plan.hashMonthly) {
      setRenewing(false);
      return;
    }

    const result = await transferTokens(chain.userWalletAddress, ENTERPRISE_PAYMENT_ADDRESS, String(plan.hashMonthly));

    if (result.success && result.txHash && isValidTxHash(result.txHash)) {
      // Verify deduction
      const balanceAfter = await getOnChainBalance(chain.userWalletAddress);
      const deducted = (parseFloat(balance) || 0) - (parseFloat(balanceAfter) || 0);
      if (deducted >= plan.hashMonthly * 0.95) {
        await renewSubscription(result.txHash, chain.userWalletAddress);
        await reload();
      }
    }
    setRenewing(false);
  };

  const copyKey = (text: string, setter: (v: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setter(true);
    setTimeout(() => setter(false), 2000);
  };

  const plan = sub ? PLANS[sub.tier] : null;
  const daysLeft = sub ? getDaysRemaining(sub) : 0;
  const usagePct = sub ? getUsagePercentage(sub, usage) : 0;

  // ── IDENTITY GATE ──
  if (!chain.userWalletAddress || !chain.isHuman) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Nav navigate={navigate} />
        <div className="max-w-lg mx-auto px-6 py-20 text-center">
          <div className="w-20 h-20 mx-auto mb-6 rounded-2xl flex items-center justify-center" style={{
            background: "hsl(var(--bloom-pink) / 0.1)",
            border: "1px solid hsl(var(--bloom-pink) / 0.3)",
          }}>
            <Lock className="w-8 h-8" style={{ color: "hsl(var(--bloom-pink))" }} />
          </div>
          <h1 className="font-orbitron text-2xl font-bold mb-3" style={{ color: "hsl(var(--foreground))" }}>
            Identity Verification Required
          </h1>
          <p className="font-mono text-sm text-muted-foreground mb-6 max-w-md mx-auto leading-relaxed">
            To access Enterprise API services, you must first verify your identity through our Genesis protocol. 
            This ensures that only verified humans can obtain API keys.
          </p>
          <div className="rounded-xl border p-4 mb-6 text-left space-y-3" style={{
            borderColor: "hsl(var(--border))", background: "hsl(var(--card))",
          }}>
            <div className="flex items-center gap-3">
              <Fingerprint className="w-5 h-5" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <div>
                <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>Step 1: Genesis Verification</div>
                <div className="font-mono text-[10px] text-muted-foreground">Complete identity proof on the home page</div>
              </div>
              {chain.userWalletAddress ? (
                <CheckCircle className="w-4 h-4 ml-auto" style={{ color: "hsl(var(--bloom-cyan))" }} />
              ) : (
                <XCircle className="w-4 h-4 ml-auto text-muted-foreground" />
              )}
            </div>
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <div>
                <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>Step 2: Mining Session</div>
                <div className="font-mono text-[10px] text-muted-foreground">Mine enough HASH tokens for your plan</div>
              </div>
              <XCircle className="w-4 h-4 ml-auto text-muted-foreground" />
            </div>
            <div className="flex items-center gap-3">
              <Key className="w-5 h-5" style={{ color: "hsl(var(--bloom-cyan))" }} />
              <div>
                <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>Step 3: Pay & Activate</div>
                <div className="font-mono text-[10px] text-muted-foreground">On-chain payment verifies your API key</div>
              </div>
              <XCircle className="w-4 h-4 ml-auto text-muted-foreground" />
            </div>
          </div>
          <button onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-105"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: "hsl(var(--bloom-dark))",
            }}>
            <Fingerprint className="w-4 h-4" /> Go to Genesis Verification
          </button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Nav navigate={navigate} />
        <div className="max-w-2xl mx-auto px-6 py-20 text-center">
          <div className="font-mono text-sm text-muted-foreground animate-pulse">Loading subscription data…</div>
        </div>
      </div>
    );
  }

  // ── PURCHASE FLOW ──
  if (!sub || showPurchase) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Nav navigate={navigate} />
        <div className="max-w-2xl mx-auto px-6 py-12">
          <h1 className="font-orbitron text-2xl font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>
            {sub ? "Upgrade Plan" : "Activate API Access"}
          </h1>
          <p className="font-mono text-sm text-muted-foreground mb-3">
            Select your plan and complete on-chain payment in $HASH to receive your signed API key.
          </p>

          {/* Verified identity badge */}
          <div className="flex items-center gap-2 mb-6 px-3 py-2 rounded-lg border" style={{
            borderColor: "hsl(var(--bloom-cyan) / 0.3)", background: "hsl(var(--bloom-cyan) / 0.05)",
          }}>
            <CheckCircle className="w-4 h-4" style={{ color: "hsl(var(--bloom-cyan))" }} />
            <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Identity Verified · Wallet {chain.userWalletAddress?.slice(0, 6)}…{chain.userWalletAddress?.slice(-4)}
            </span>
          </div>

          {/* Plan selector */}
          <div className="grid gap-3 mb-6">
            {(Object.keys(PLANS) as PlanTier[]).map(tier => {
              const p = PLANS[tier];
              return (
                <button key={tier} onClick={() => setSelectedTier(tier)}
                  className="text-left rounded-xl border p-4 transition-all hover:scale-[1.01]"
                  style={{
                    borderColor: selectedTier === tier ? "hsl(var(--bloom-pink) / 0.5)" : "hsl(var(--border))",
                    background: selectedTier === tier ? "hsl(var(--bloom-pink) / 0.05)" : "hsl(var(--card))",
                  }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{p.name}</span>
                      <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                        {p.verificationLimit === 0 ? "Unlimited" : p.verificationLimit.toLocaleString()} verifications/mo
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-orbitron text-lg font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
                        {p.hashMonthly.toLocaleString()}
                      </span>
                      <span className="font-mono text-[10px] text-muted-foreground ml-1">HASH/mo</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Company details */}
          <div className="rounded-xl border p-5 space-y-4 mb-6" style={{
            borderColor: "hsl(var(--border))", background: "hsl(var(--card))",
          }}>
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">Company Details</div>
            <div className="grid md:grid-cols-2 gap-3">
              <InputField label="Company Name *" value={companyName} onChange={setCompanyName} placeholder="Acme Corp" />
              <InputField label="Email *" value={companyEmail} onChange={setCompanyEmail} placeholder="billing@acme.com" type="email" />
              <InputField label="Address" value={companyAddress} onChange={setCompanyAddress} placeholder="123 Main St, City" />
              <InputField label="VAT ID (optional)" value={companyVatId} onChange={setCompanyVatId} placeholder="DE123456789" />
            </div>
          </div>

          {/* Payment summary */}
          <div className="rounded-xl border p-5 mb-6" style={{
            borderColor: "hsl(var(--bloom-cyan) / 0.2)", background: "hsl(var(--bloom-cyan) / 0.03)",
          }}>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-xs text-muted-foreground">Payment Amount</span>
              <span className="font-orbitron text-xl font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                {PLANS[selectedTier].hashMonthly.toLocaleString()} HASH
              </span>
            </div>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-[10px] text-muted-foreground">From Wallet</span>
              <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                {chain.userWalletAddress?.slice(0, 10)}…{chain.userWalletAddress?.slice(-8)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-muted-foreground">Payment To</span>
              <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                {ENTERPRISE_PAYMENT_ADDRESS.slice(0, 10)}…{ENTERPRISE_PAYMENT_ADDRESS.slice(-8)}
              </span>
            </div>

            {/* Security steps indicator */}
            {purchasing && (
              <div className="mt-4 space-y-2 pt-3 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                <StepIndicator step="verifying" current={purchaseStep} label="Verifying wallet balance" />
                <StepIndicator step="paying" current={purchaseStep} label="Executing on-chain payment" />
                <StepIndicator step="confirming" current={purchaseStep} label="Confirming payment receipt" />
              </div>
            )}
          </div>

          {purchaseError && (
            <div className="rounded-lg border p-3 mb-4 flex items-start gap-2" style={{
              borderColor: "hsl(var(--destructive) / 0.3)", background: "hsl(var(--destructive) / 0.05)",
            }}>
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "hsl(var(--destructive))" }} />
              <span className="font-mono text-xs leading-relaxed" style={{ color: "hsl(var(--destructive))" }}>{purchaseError}</span>
            </div>
          )}

          <button onClick={handlePurchase} disabled={purchasing}
            className="w-full py-3.5 rounded-xl font-mono text-sm font-bold tracking-wider transition-all hover:scale-[1.01] disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: "hsl(var(--bloom-dark))",
            }}>
            {purchasing
              ? purchaseStep === "verifying" ? "⏳ Verifying Balance…"
              : purchaseStep === "paying" ? "⏳ Processing Payment…"
              : purchaseStep === "confirming" ? "⏳ Confirming Receipt…"
              : "⏳ Processing…"
              : `🔒 PAY ${PLANS[selectedTier].hashMonthly.toLocaleString()} HASH & ACTIVATE`
            }
          </button>

          <p className="font-mono text-[9px] text-center text-muted-foreground mt-3">
            🔐 Payment is verified on-chain. API key is cryptographically signed to your wallet.
          </p>

          {sub && (
            <button onClick={() => setShowPurchase(false)}
              className="w-full mt-3 py-2 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
              ← Back to Account
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── ACTIVE SUBSCRIPTION DASHBOARD ──
  const expiry = getExpiryInfo(sub);

  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <Nav navigate={navigate} />

      {/* EXPIRED BANNER — hard block */}
      {expiry.isExpired && (
        <div className="border-b" style={{ borderColor: "hsl(var(--destructive) / 0.3)", background: "hsl(var(--destructive) / 0.08)" }}>
          <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-4">
            <AlertTriangle className="w-6 h-6 shrink-0" style={{ color: "hsl(var(--destructive))" }} />
            <div className="flex-1">
              <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--destructive))" }}>
                ⛔ API Access Expired — Prepaid Period Ended
              </div>
              <div className="font-mono text-[10px] text-muted-foreground">
                Your 30-day prepaid period expired on {expiry.expiresAt.toLocaleDateString()}. 
                API key is disabled. Renew with a new HASH payment to reactivate.
                A new API key will be issued upon renewal.
              </div>
            </div>
            <button onClick={handleRenew} disabled={renewing}
              className="shrink-0 font-mono text-[10px] font-bold px-4 py-2.5 rounded-xl transition-all hover:scale-[1.02] disabled:opacity-50"
              style={{ background: "hsl(var(--bloom-pink))", color: "hsl(var(--bloom-dark))" }}>
              {renewing ? "⏳ Processing…" : `🔄 RENEW — ${plan?.hashMonthly.toLocaleString()} HASH`}
            </button>
          </div>
        </div>
      )}

      {/* Expiring soon warning */}
      {!expiry.isExpired && expiry.daysLeft <= 5 && (
        <div className="border-b" style={{ borderColor: "hsl(var(--bloom-pink) / 0.3)", background: "hsl(var(--bloom-pink) / 0.05)" }}>
          <div className="max-w-5xl mx-auto px-6 py-3 flex items-center gap-3">
            <AlertTriangle className="w-4 h-4" style={{ color: "hsl(var(--bloom-pink))" }} />
            <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-pink))" }}>
              ⚠️ Subscription expires in {expiry.daysLeft} day{expiry.daysLeft !== 1 ? "s" : ""} ({expiry.hoursLeft}h). 
              Renew now to avoid API disruption. A new API key will be issued.
            </span>
            <button onClick={handleRenew} disabled={renewing}
              className="ml-auto shrink-0 font-mono text-[9px] font-bold px-3 py-1.5 rounded-lg transition-all hover:scale-[1.02]"
              style={{ background: "hsl(var(--bloom-pink) / 0.15)", color: "hsl(var(--bloom-pink))", border: "1px solid hsl(var(--bloom-pink) / 0.3)" }}>
              Renew Early
            </button>
          </div>
        </div>
      )}

      {/* Account Header */}
      <div className="border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-5xl mx-auto px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="font-orbitron text-xl font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {sub.companyName}
              </h1>
              <span className="px-2 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-wider" style={{
                background: sub.status === "active" ? "hsl(var(--bloom-cyan) / 0.15)" : "hsl(var(--destructive) / 0.15)",
                color: sub.status === "active" ? "hsl(var(--bloom-cyan))" : "hsl(var(--destructive))",
              }}>
                {sub.status.toUpperCase()}
              </span>
            </div>
            <p className="font-mono text-xs text-muted-foreground">
              {plan?.name} · {daysLeft} days remaining · {sub.companyEmail}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={simulateUsage}
              className="font-mono text-[9px] font-bold px-3 py-2 rounded-lg border transition-all hover:scale-[1.02]"
              style={{ borderColor: "hsl(var(--bloom-cyan) / 0.3)", color: "hsl(var(--bloom-cyan))", background: "hsl(var(--bloom-cyan) / 0.08)" }}>
              ⚡ Simulate API Call
            </button>
            {sub.status === "expired" && (
              <button onClick={handleRenew} disabled={renewing}
                className="font-mono text-[9px] font-bold px-3 py-2 rounded-lg transition-all hover:scale-[1.02] disabled:opacity-50"
                style={{ background: "hsl(var(--bloom-pink))", color: "hsl(var(--bloom-dark))" }}>
                {renewing ? "…" : "🔄 Renew Now"}
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="max-w-5xl mx-auto px-6 flex gap-0">
          {([
            { key: "overview" as AccountTab, label: "Overview", icon: Shield },
            { key: "usage" as AccountTab, label: "Usage", icon: BarChart3 },
            { key: "billing" as AccountTab, label: "Billing", icon: FileText },
            { key: "api" as AccountTab, label: "API Key", icon: Key },
          ]).map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className="flex items-center gap-1.5 px-4 py-2.5 font-mono text-[10px] font-semibold tracking-wider uppercase border-b-2 transition-all"
              style={{
                color: tab === t.key ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t.key ? "hsl(var(--bloom-pink))" : "transparent",
              }}>
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6">
        {/* ── OVERVIEW ── */}
        {tab === "overview" && (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Current Plan" value={plan?.name || "—"} accent="pink" />
            <StatCard label="Days Remaining" value={String(daysLeft)} accent={daysLeft < 5 ? "red" : "cyan"} />
            <StatCard label="Monthly Cost" value={`${plan?.hashMonthly.toLocaleString()} HASH`} accent="cyan" />

            {/* Usage gauge */}
            <div className="md:col-span-2 lg:col-span-3 rounded-xl border p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">API Usage This Month</span>
                <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  {(usage?.verifications || 0).toLocaleString()} / {plan?.verificationLimit === 0 ? "∞" : plan?.verificationLimit.toLocaleString()}
                </span>
              </div>
              <div className="h-3 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
                <div className="h-full rounded-full transition-all duration-500" style={{
                  width: `${plan?.verificationLimit === 0 ? 5 : usagePct}%`,
                  background: usagePct > 80 ? "hsl(var(--destructive))" : "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                }} />
              </div>
              <div className="flex justify-between mt-2">
                <span className="font-mono text-[10px] text-muted-foreground">
                  ✓ {usage?.successfulVerifications || 0} successful · ✗ {usage?.failedVerifications || 0} failed
                </span>
                <span className="font-mono text-[10px]" style={{
                  color: usagePct > 80 ? "hsl(var(--destructive))" : "hsl(var(--muted-foreground))",
                }}>
                  {plan?.verificationLimit === 0 ? "Unlimited" : `${usagePct.toFixed(1)}% used`}
                </span>
              </div>
            </div>

            <StatCard label="API Key" value={`${sub.apiKey.slice(0, 12)}…`} accent="cyan" />
            <StatCard label="Activated" value={new Date(sub.activatedAt).toLocaleDateString()} accent="pink" />
            <StatCard label="Payment TX" value={`${sub.paymentTxHash.slice(0, 10)}…`} accent="cyan" />
          </div>
        )}

        {/* ── USAGE ── */}
        {tab === "usage" && (
          <div className="space-y-4">
            <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Monthly Usage History</div>
              {allUsage.length === 0 ? (
                <p className="font-mono text-sm text-muted-foreground text-center py-8">No usage data yet. Use the "Simulate API Call" button to test.</p>
              ) : (
                <div className="space-y-2">
                  {allUsage.map(u => (
                    <div key={u.month} className="flex items-center justify-between py-3 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                      <span className="font-mono text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>{u.month}</span>
                      <div className="flex items-center gap-4">
                        <span className="font-mono text-xs flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" style={{ color: "hsl(var(--bloom-cyan))" }} />
                          {u.successfulVerifications}
                        </span>
                        <span className="font-mono text-xs flex items-center gap-1">
                          <XCircle className="w-3 h-3" style={{ color: "hsl(var(--destructive))" }} />
                          {u.failedVerifications}
                        </span>
                        <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
                          {u.verifications.toLocaleString()} total
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── BILLING ── */}
        {tab === "billing" && (
          <div className="space-y-4">
            <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Subscription</div>
              <div className="grid md:grid-cols-3 gap-4">
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground mb-1">Plan</div>
                  <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>{plan?.name}</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground mb-1">Billing Cycle</div>
                  <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>Monthly (30 days)</div>
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground mb-1">Next Payment</div>
                  <div className="font-mono text-sm font-bold" style={{ color: daysLeft < 5 ? "hsl(var(--destructive))" : "hsl(var(--bloom-cyan))" }}>
                    {new Date(sub.currentPeriodEnd).toLocaleDateString()} ({daysLeft}d)
                  </div>
                </div>
              </div>
              <div className="mt-4 pt-3 border-t flex items-center gap-2" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="font-mono text-[10px] text-muted-foreground">
                  🔗 Payment TX: <a href={`https://basescan.org/tx/${sub.paymentTxHash}`} target="_blank" rel="noopener noreferrer"
                    className="underline" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {sub.paymentTxHash.slice(0, 16)}…{sub.paymentTxHash.slice(-8)}
                  </a>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={handleRenew} disabled={renewing || (sub.status === "active" && daysLeft > 5)}
                  className="font-mono text-[9px] font-bold px-4 py-2 rounded-lg border transition-all hover:scale-[1.02] disabled:opacity-40"
                  style={{ borderColor: "hsl(var(--bloom-cyan) / 0.3)", color: "hsl(var(--bloom-cyan))" }}>
                  <RefreshCw className="w-3 h-3 inline mr-1" /> Renew Early
                </button>
                <button onClick={async () => { await cancelSubscription(); await reload(); }}
                  className="font-mono text-[9px] font-bold px-4 py-2 rounded-lg border transition-all hover:scale-[1.02]"
                  style={{ borderColor: "hsl(var(--destructive) / 0.3)", color: "hsl(var(--destructive))" }}>
                  Cancel Subscription
                </button>
              </div>
            </div>

            {/* Payment address */}
            <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-2">Payment Address ($HASH)</div>
              <div className="flex items-center gap-2">
                <code className="flex-1 font-mono text-xs break-all" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  {ENTERPRISE_PAYMENT_ADDRESS}
                </code>
                <button onClick={() => copyKey(ENTERPRISE_PAYMENT_ADDRESS, setCopied)}
                  className="shrink-0 p-2 rounded-lg border transition-all" style={{ borderColor: "hsl(var(--border))" }}>
                  <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>
              {copied && <p className="font-mono text-[9px] mt-1" style={{ color: "hsl(var(--bloom-cyan))" }}>✓ Copied</p>}
            </div>

            {/* Invoices */}
            <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Invoices</div>
              {invoices.length === 0 ? (
                <p className="font-mono text-sm text-muted-foreground text-center py-6">No invoices yet.</p>
              ) : (
                <div className="space-y-2">
                  {invoices.map(inv => (
                    <div key={inv.id} className="flex items-center justify-between py-3 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                      <div>
                        <div className="font-mono text-xs font-semibold" style={{ color: "hsl(var(--foreground))" }}>{inv.id}</div>
                        <div className="font-mono text-[10px] text-muted-foreground">{inv.month} · {PLANS[inv.tier].name}</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
                            {inv.hashAmount.toLocaleString()} HASH
                          </div>
                          <div className="font-mono text-[10px] text-muted-foreground">${inv.grossAmount.toFixed(2)}</div>
                        </div>
                        <span className="px-1.5 py-0.5 rounded text-[8px] font-bold" style={{
                          background: "hsl(var(--bloom-cyan) / 0.15)", color: "hsl(var(--bloom-cyan))",
                        }}>PAID</span>
                        <button onClick={() => generateInvoicePdf(inv)}
                          className="p-2 rounded-lg border transition-all hover:scale-105"
                          style={{ borderColor: "hsl(var(--bloom-pink) / 0.3)" }}>
                          <Download className="w-3.5 h-3.5" style={{ color: "hsl(var(--bloom-pink))" }} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── API KEY ── */}
        {tab === "api" && (
          <div className="space-y-4">
            {/* EXPIRED — block API key display */}
            {expiry.isExpired ? (
              <div className="rounded-xl border p-8 text-center" style={{
                borderColor: "hsl(var(--destructive) / 0.3)", background: "hsl(var(--destructive) / 0.05)",
              }}>
                <Lock className="w-10 h-10 mx-auto mb-4" style={{ color: "hsl(var(--destructive))" }} />
                <div className="font-orbitron text-lg font-bold mb-2" style={{ color: "hsl(var(--destructive))" }}>
                  API Key Disabled
                </div>
                <p className="font-mono text-xs text-muted-foreground mb-4 max-w-md mx-auto">
                  Your 30-day prepaid period expired on {expiry.expiresAt.toLocaleDateString()}.
                  The API key <code className="px-1 py-0.5 rounded" style={{ background: "hsl(var(--muted))" }}>{sub.apiKey.slice(0, 12)}…</code> is 
                  no longer valid. Renew your subscription to receive a new signed API key.
                </p>
                <button onClick={handleRenew} disabled={renewing}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-mono text-sm font-bold transition-all hover:scale-[1.02] disabled:opacity-50"
                  style={{ background: "hsl(var(--bloom-pink))", color: "hsl(var(--bloom-dark))" }}>
                  {renewing ? "⏳ Processing…" : `🔄 RENEW — ${plan?.hashMonthly.toLocaleString()} HASH`}
                </button>
                <p className="font-mono text-[9px] text-muted-foreground mt-3">
                  On-chain payment required. New API key will be generated upon renewal.
                </p>
              </div>
            ) : (
              <>
                {/* Security notice */}
                <div className="rounded-xl border p-4 flex items-start gap-3" style={{
                  borderColor: "hsl(var(--bloom-cyan) / 0.2)", background: "hsl(var(--bloom-cyan) / 0.04)",
                }}>
                  <Shield className="w-5 h-5 mt-0.5 shrink-0" style={{ color: "hsl(var(--bloom-cyan))" }} />
                  <div>
                    <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>Signed API Key · Expires {expiry.expiresAt.toLocaleDateString()}</div>
                    <div className="font-mono text-[9px] text-muted-foreground">
                      This key is cryptographically signed to your wallet ({sub.walletAddress.slice(0, 6)}…{sub.walletAddress.slice(-4)}) 
                      and payment TX ({sub.paymentTxHash.slice(0, 10)}…). Valid for {expiry.daysLeft} more days. 
                      After expiry, a new prepaid payment is required.
                    </div>
                  </div>
                </div>

                {/* Expiry countdown */}
                <div className="rounded-xl border p-4 flex items-center justify-between" style={{
                  borderColor: expiry.daysLeft <= 5 ? "hsl(var(--bloom-pink) / 0.3)" : "hsl(var(--border))",
                  background: expiry.daysLeft <= 5 ? "hsl(var(--bloom-pink) / 0.04)" : "hsl(var(--card))",
                }}>
                  <div>
                    <div className="font-mono text-[9px] tracking-[2px] uppercase text-muted-foreground">Key Valid Until</div>
                    <div className="font-mono text-sm font-bold" style={{ 
                      color: expiry.daysLeft <= 5 ? "hsl(var(--bloom-pink))" : "hsl(var(--bloom-cyan))" 
                    }}>
                      {expiry.expiresAt.toLocaleDateString()} · {expiry.daysLeft}d {expiry.hoursLeft % 24}h remaining
                    </div>
                  </div>
                  <div className="font-mono text-[9px] px-2 py-1 rounded" style={{
                    background: "hsl(var(--bloom-cyan) / 0.1)", color: "hsl(var(--bloom-cyan))",
                  }}>
                    PREPAID 30-DAY
                  </div>
                </div>

                <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.2)", background: "hsl(var(--card))" }}>
                  <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Your API Key</div>
                  <p className="font-mono text-[10px] text-muted-foreground mb-3">
                    Use this key in the <code className="px-1 py-0.5 rounded" style={{ background: "hsl(var(--muted))" }}>Authorization</code> header.
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-sm font-semibold break-all px-4 py-3 rounded-xl border" style={{
                      borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                      background: "hsl(var(--bloom-cyan) / 0.04)",
                      color: "hsl(var(--bloom-cyan))",
                    }}>
                      {sub.apiKey}
                    </code>
                    <button onClick={() => copyKey(sub.apiKey, setApiKeyCopied)}
                      className="shrink-0 px-4 py-3 rounded-xl border font-mono text-[9px] font-bold transition-all hover:scale-[1.02]"
                      style={{ borderColor: "hsl(var(--bloom-cyan) / 0.3)", color: "hsl(var(--bloom-cyan))", background: "hsl(var(--bloom-cyan) / 0.08)" }}>
                      {apiKeyCopied ? "✓ COPIED" : "COPY"}
                    </button>
                  </div>
                </div>

                {/* Quick start */}
                <div className="rounded-xl border overflow-hidden" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="flex items-center gap-2 px-5 py-3 border-b" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--destructive) / 0.6)" }} />
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-pink) / 0.5)" }} />
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(var(--bloom-cyan) / 0.5)" }} />
                    <span className="ml-3 font-mono text-[10px] text-muted-foreground">Quick Start</span>
                  </div>
                  <pre className="p-5 overflow-x-auto" style={{ background: "hsl(var(--background))" }}>
                    <code className="font-mono text-xs leading-relaxed" style={{ color: "hsl(var(--bloom-cyan) / 0.9)" }}>
{`curl -X POST https://api.openos.id/v1/verify \\
  -H "Authorization: Bearer ${sub.apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "session_id": "sess_test_001",
    "rounds": 7,
    "threshold": 5,
    "match_confidence": 1.0
  }'`}
                    </code>
                  </pre>
                </div>

                {/* Endpoints */}
                <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--card))" }}>
                  <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Available Endpoints</div>
                  <div className="space-y-3">
                    {[
                      { method: "POST", path: "/v1/verify", desc: "Start 7-round identity verification" },
                      { method: "GET", path: "/v1/verify/:id", desc: "Get verification result" },
                      { method: "POST", path: "/v1/verify/:id/round", desc: "Submit round data" },
                      { method: "GET", path: "/v1/identity/:hash", desc: "Lookup identity by proof hash" },
                      { method: "GET", path: "/v1/usage", desc: "Current billing cycle usage" },
                      { method: "GET", path: "/v1/health", desc: "API health check" },
                    ].map(ep => (
                      <div key={ep.path} className="flex items-center gap-3 py-2">
                        <span className="px-2 py-0.5 rounded font-mono text-[9px] font-bold" style={{
                          background: ep.method === "POST" ? "hsl(var(--bloom-pink) / 0.15)" : "hsl(var(--bloom-cyan) / 0.15)",
                          color: ep.method === "POST" ? "hsl(var(--bloom-pink))" : "hsl(var(--bloom-cyan))",
                        }}>{ep.method}</span>
                        <code className="font-mono text-xs" style={{ color: "hsl(var(--foreground))" }}>{ep.path}</code>
                        <span className="font-mono text-[10px] text-muted-foreground ml-auto">{ep.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ──

function Nav({ navigate }: { navigate: (path: string) => void }) {
  return (
    <nav className="border-b sticky top-0 z-50 backdrop-blur-xl" style={{
      borderColor: "hsl(var(--border))", background: "hsl(var(--background) / 0.85)",
    }}>
      <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
        <button onClick={() => navigate("/enterprise")} className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{
            background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
          }}>
            <span className="text-sm font-bold" style={{ color: "hsl(var(--bloom-dark))" }}>◈</span>
          </div>
          <span className="font-orbitron text-sm font-bold tracking-wider" style={{ color: "hsl(var(--foreground))" }}>
            OPEN<span style={{ color: "hsl(var(--bloom-pink))" }}>OS</span>
          </span>
        </button>
        <div className="flex items-center gap-4">
          <ThemeToggle />
          <button onClick={() => navigate("/enterprise")} className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
            ← Enterprise
          </button>
          <button onClick={() => navigate("/")} className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
            Home
          </button>
        </div>
      </div>
    </nav>
  );
}

function StatCard({ label, value, accent }: { label: string; value: string; accent: "pink" | "cyan" | "red" }) {
  const colors = {
    pink: { border: "hsl(var(--bloom-pink) / 0.2)", color: "hsl(var(--bloom-pink))", bg: "hsl(var(--bloom-pink) / 0.04)" },
    cyan: { border: "hsl(var(--bloom-cyan) / 0.2)", color: "hsl(var(--bloom-cyan))", bg: "hsl(var(--bloom-cyan) / 0.04)" },
    red: { border: "hsl(var(--destructive) / 0.2)", color: "hsl(var(--destructive))", bg: "hsl(var(--destructive) / 0.04)" },
  }[accent];
  return (
    <div className="rounded-xl border p-4" style={{ borderColor: colors.border, background: colors.bg }}>
      <div className="font-mono text-[9px] tracking-[2px] uppercase text-muted-foreground mb-1">{label}</div>
      <div className="font-mono text-lg font-bold" style={{ color: colors.color }}>{value}</div>
    </div>
  );
}

function StepIndicator({ step, current, label }: { step: string; current: string; label: string }) {
  const steps = ["verifying", "paying", "confirming"];
  const stepIdx = steps.indexOf(step);
  const currentIdx = steps.indexOf(current);
  const isDone = stepIdx < currentIdx;
  const isActive = step === current;

  return (
    <div className="flex items-center gap-2">
      <div className="w-4 h-4 rounded-full flex items-center justify-center text-[8px]" style={{
        background: isDone ? "hsl(var(--bloom-cyan) / 0.2)" : isActive ? "hsl(var(--bloom-pink) / 0.2)" : "hsl(var(--muted))",
        color: isDone ? "hsl(var(--bloom-cyan))" : isActive ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
      }}>
        {isDone ? "✓" : isActive ? "◉" : "○"}
      </div>
      <span className="font-mono text-[10px]" style={{
        color: isDone ? "hsl(var(--bloom-cyan))" : isActive ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
        fontWeight: isActive ? 700 : 400,
      }}>
        {label}
      </span>
    </div>
  );
}

function InputField({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string;
}) {
  return (
    <div>
      <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        maxLength={254}
        className="w-full px-4 py-2.5 rounded-xl font-mono text-sm border focus:outline-none transition-colors"
        style={{ background: "hsl(var(--input))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
    </div>
  );
}

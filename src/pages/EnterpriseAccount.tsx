/**
 * Enterprise Account Dashboard — subscription, usage, billing, API key, invoice download.
 */
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Key, Shield, BarChart3, FileText, RefreshCw, Copy, Download, AlertTriangle, CheckCircle, XCircle, ArrowRight } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import {
  getSubscription, activateSubscription, renewSubscription, cancelSubscription,
  getCurrentUsage, getAllUsage, getAllInvoices, getDaysRemaining, getUsagePercentage,
  recordVerification, PLANS, ENTERPRISE_PAYMENT_ADDRESS,
  type Subscription, type PlanTier, type Invoice, type UsageRecord,
} from "@/lib/enterprise-billing";
import { generateInvoicePdf } from "@/lib/enterprise-invoice-pdf";
import { transferTokens } from "@/lib/wallet-actions";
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

  // Purchase flow
  const [showPurchase, setShowPurchase] = useState(false);
  const [selectedTier, setSelectedTier] = useState<PlanTier>("business");
  const [companyName, setCompanyName] = useState("");
  const [companyEmail, setCompanyEmail] = useState("");
  const [companyAddress, setCompanyAddress] = useState("");
  const [companyVatId, setCompanyVatId] = useState("");
  const [purchasing, setPurchasing] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");

  // Renewal
  const [renewing, setRenewing] = useState(false);

  const reload = useCallback(() => {
    setSub(getSubscription());
    setUsage(getCurrentUsage());
    setAllUsage(getAllUsage());
    setInvoices(getAllInvoices());
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // Simulate API usage for demo purposes
  const simulateUsage = () => {
    const success = Math.random() > 0.1;
    recordVerification(success);
    reload();
  };

  const handlePurchase = async () => {
    if (!companyName.trim() || !companyEmail.trim()) {
      setPurchaseError("Company name and email are required.");
      return;
    }
    if (!chain.userWalletAddress) {
      setPurchaseError("Wallet not connected. Go to home page first.");
      return;
    }

    setPurchasing(true);
    setPurchaseError("");

    const plan = PLANS[selectedTier];
    const requiredAmount = plan.hashMonthly;

    // 1. Check balance BEFORE payment
    const { getOnChainBalance } = await import("@/lib/mining-contract");
    const balanceBefore = await getOnChainBalance(chain.userWalletAddress);
    const balanceNum = parseFloat(balanceBefore) || 0;

    if (balanceNum < requiredAmount) {
      setPurchaseError(
        `Insufficient balance: You have ${balanceNum.toFixed(2)} HASH but need ${requiredAmount.toLocaleString()} HASH. Mine more tokens first.`
      );
      setPurchasing(false);
      return;
    }

    // 2. Execute transfer
    const result = await transferTokens(chain.userWalletAddress, ENTERPRISE_PAYMENT_ADDRESS, String(requiredAmount));

    if (!result.success) {
      setPurchaseError(result.error || "Payment failed. No tokens were deducted.");
      setPurchasing(false);
      return;
    }

    // 3. Verify payment — check balance AFTER to confirm tokens were actually deducted
    const balanceAfter = await getOnChainBalance(chain.userWalletAddress);
    const balanceAfterNum = parseFloat(balanceAfter) || 0;
    const deducted = balanceNum - balanceAfterNum;

    if (deducted < requiredAmount * 0.95) {
      // Tokens were NOT actually deducted — transaction may have silently failed
      setPurchaseError(
        `Payment verification failed: Expected ${requiredAmount} HASH deduction but only ${deducted.toFixed(2)} HASH was deducted. TX: ${result.txHash || "unknown"}. Please try again or contact support.`
      );
      setPurchasing(false);
      return;
    }

    // 4. Payment confirmed — activate subscription
    if (!result.txHash) {
      setPurchaseError("Payment processed but no transaction hash received. Contact support.");
      setPurchasing(false);
      return;
    }

    activateSubscription(
      selectedTier, companyName.trim(), companyEmail.trim(),
      result.txHash,
      companyAddress.trim() || undefined,
      companyVatId.trim() || undefined,
    );

    setPurchasing(false);
    setShowPurchase(false);
    reload();
  };

  const handleRenew = async () => {
    if (!sub || !chain.userWalletAddress) return;
    setRenewing(true);

    const plan = PLANS[sub.tier];
    const result = await transferTokens(chain.userWalletAddress, ENTERPRISE_PAYMENT_ADDRESS, String(plan.hashMonthly));

    if (result.success) {
      renewSubscription(result.txHash || "0x" + Math.random().toString(16).slice(2));
      reload();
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

  // ── No subscription — show purchase flow ──
  if (!sub || showPurchase) {
    return (
      <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
        <Nav navigate={navigate} />
        <div className="max-w-2xl mx-auto px-6 py-12">
          <h1 className="font-orbitron text-2xl font-bold mb-2" style={{ color: "hsl(var(--foreground))" }}>
            {sub ? "Upgrade Plan" : "Activate API Access"}
          </h1>
          <p className="font-mono text-sm text-muted-foreground mb-8">
            Select your plan and complete payment in $HASH to receive your API key.
          </p>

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
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] text-muted-foreground">Payment To</span>
              <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                {ENTERPRISE_PAYMENT_ADDRESS.slice(0, 10)}…{ENTERPRISE_PAYMENT_ADDRESS.slice(-8)}
              </span>
            </div>
          </div>

          {purchaseError && (
            <div className="rounded-lg border p-3 mb-4 flex items-center gap-2" style={{
              borderColor: "hsl(var(--destructive) / 0.3)", background: "hsl(var(--destructive) / 0.05)",
            }}>
              <AlertTriangle className="w-4 h-4" style={{ color: "hsl(var(--destructive))" }} />
              <span className="font-mono text-xs" style={{ color: "hsl(var(--destructive))" }}>{purchaseError}</span>
            </div>
          )}

          <button onClick={handlePurchase} disabled={purchasing}
            className="w-full py-3.5 rounded-xl font-mono text-sm font-bold tracking-wider transition-all hover:scale-[1.01] disabled:opacity-50"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
              color: "hsl(var(--bloom-dark))",
            }}>
            {purchasing ? "Processing Payment…" : `PAY ${PLANS[selectedTier].hashMonthly.toLocaleString()} HASH & ACTIVATE`}
          </button>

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

  // ── Active subscription dashboard ──
  return (
    <div className="min-h-screen" style={{ background: "hsl(var(--background))" }}>
      <Nav navigate={navigate} />

      {/* Account Header */}
      <div className="border-b" style={{ borderColor: "hsl(var(--border))" }}>
        <div className="max-w-5xl mx-auto px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="font-orbitron text-xl font-bold" style={{ color: "hsl(var(--foreground))" }}>
                {sub.companyName}
              </h1>
              <span className={`px-2 py-0.5 rounded-full font-mono text-[9px] font-bold tracking-wider ${
                sub.status === "active" ? "" : ""
              }`} style={{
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
            {/* Plan Card */}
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

            {/* Quick info */}
            <StatCard label="API Key" value={`${sub.apiKey.slice(0, 12)}…`} accent="cyan" />
            <StatCard label="Activated" value={new Date(sub.activatedAt).toLocaleDateString()} accent="pink" />
            <StatCard label="Invoices" value={String(invoices.length)} accent="cyan" />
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
            {/* Subscription summary */}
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
              <div className="mt-4 flex gap-2">
                <button onClick={handleRenew} disabled={renewing || sub.status === "active" && daysLeft > 5}
                  className="font-mono text-[9px] font-bold px-4 py-2 rounded-lg border transition-all hover:scale-[1.02] disabled:opacity-40"
                  style={{ borderColor: "hsl(var(--bloom-cyan) / 0.3)", color: "hsl(var(--bloom-cyan))" }}>
                  <RefreshCw className="w-3 h-3 inline mr-1" /> Renew Early
                </button>
                <button onClick={() => { cancelSubscription(); reload(); }}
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

            {/* Invoices list */}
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
            <div className="rounded-xl border p-5" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.2)", background: "hsl(var(--card))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-4">Your API Key</div>
              <p className="font-mono text-[10px] text-muted-foreground mb-3">
                Use this key in the <code className="px-1 py-0.5 rounded" style={{ background: "hsl(var(--muted))" }}>Authorization</code> header of your API requests.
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

function InputField({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder: string; type?: string;
}) {
  return (
    <div>
      <label className="font-mono text-[10px] text-muted-foreground tracking-wider uppercase block mb-1.5">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="w-full px-4 py-2.5 rounded-xl font-mono text-sm border focus:outline-none transition-colors"
        style={{ background: "hsl(var(--input))", borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }} />
    </div>
  );
}

/**
 * Enterprise Billing — subscription management, usage tracking, invoicing.
 * All state persisted in localStorage. Payments via HASH token on Base chain.
 */

export const ENTERPRISE_PAYMENT_ADDRESS = "0x603dd816082f7b494632C112D40Ed8279d487D39";

export type PlanTier = "starter" | "business" | "enterprise";

export interface EnterprisePlan {
  tier: PlanTier;
  name: string;
  hashMonthly: number;
  verificationLimit: number; // 0 = unlimited
  pricePerVerification: number;
  features: string[];
}

export const PLANS: Record<PlanTier, EnterprisePlan> = {
  starter: {
    tier: "starter",
    name: "Starter API",
    hashMonthly: 1200,
    verificationLimit: 10000,
    pricePerVerification: 0.12,
    features: [
      "7-Round Identity Verification API",
      "REST & WebSocket Endpoints",
      "Sandbox Environment",
      "Community Support",
      "99.5% Uptime SLA",
      "Basic Analytics Dashboard",
    ],
  },
  business: {
    tier: "business",
    name: "Business API",
    hashMonthly: 9600,
    verificationLimit: 100000,
    pricePerVerification: 0.096,
    features: [
      "Everything in Starter",
      "Behavioral Pattern Analytics",
      "Webhook Integrations",
      "Priority Support (< 4h)",
      "99.9% Uptime SLA",
      "Custom Branding / White-Label",
      "Multi-Region Deployment",
    ],
  },
  enterprise: {
    tier: "enterprise",
    name: "Enterprise",
    hashMonthly: 25000,
    verificationLimit: 0, // unlimited
    pricePerVerification: 0.064,
    features: [
      "Everything in Business",
      "Dedicated Infrastructure",
      "On-Premise Option",
      "Custom SLA (up to 99.99%)",
      "Dedicated Account Manager",
      "SOC 2 & GDPR Compliance",
      "Custom API Rate Limits",
      "24/7 Enterprise Support",
    ],
  },
};

export interface Subscription {
  tier: PlanTier;
  apiKey: string;
  companyName: string;
  companyEmail: string;
  companyAddress?: string;
  companyVatId?: string;
  activatedAt: number; // timestamp ms
  currentPeriodStart: number;
  currentPeriodEnd: number;
  paymentTxHash: string;
  status: "active" | "expired" | "cancelled";
}

export interface UsageRecord {
  month: string; // "2025-06"
  verifications: number;
  successfulVerifications: number;
  failedVerifications: number;
}

export interface Invoice {
  id: string;
  month: string;
  issuedAt: number;
  tier: PlanTier;
  companyName: string;
  companyEmail: string;
  companyAddress?: string;
  companyVatId?: string;
  hashAmount: number;
  usdEquivalent: number;
  verificationsUsed: number;
  verificationLimit: number;
  netAmount: number;
  taxRate: number;
  taxAmount: number;
  grossAmount: number;
  paymentTxHash: string;
  status: "paid" | "pending";
}

const STORAGE_KEYS = {
  subscription: "openos-enterprise-subscription",
  usage: "openos-enterprise-usage",
  invoices: "openos-enterprise-invoices",
};

// Generate a random API key
function generateApiKey(): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const segments = [8, 4, 4, 4, 12];
  return "osk_" + segments.map(len =>
    Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("")
  ).join("-");
}

// Get current month string
function getCurrentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Generate invoice ID
function generateInvoiceId(month: string): string {
  return `INV-${month.replace("-", "")}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

// ─── Subscription ───

export function getSubscription(): Subscription | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.subscription);
    if (!raw) return null;
    const sub = JSON.parse(raw) as Subscription;
    // Check expiry
    if (sub.currentPeriodEnd < Date.now()) {
      sub.status = "expired";
      localStorage.setItem(STORAGE_KEYS.subscription, JSON.stringify(sub));
    }
    return sub;
  } catch { return null; }
}

export function activateSubscription(
  tier: PlanTier,
  companyName: string,
  companyEmail: string,
  paymentTxHash: string,
  companyAddress?: string,
  companyVatId?: string,
): Subscription {
  const now = Date.now();
  const periodEnd = now + 30 * 24 * 60 * 60 * 1000; // 30 days

  const sub: Subscription = {
    tier,
    apiKey: generateApiKey(),
    companyName,
    companyEmail,
    companyAddress,
    companyVatId,
    activatedAt: now,
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    paymentTxHash,
    status: "active",
  };

  localStorage.setItem(STORAGE_KEYS.subscription, JSON.stringify(sub));

  // Create first invoice
  const plan = PLANS[tier];
  createInvoice(sub, plan, 0);

  return sub;
}

export function renewSubscription(paymentTxHash: string): Subscription | null {
  const sub = getSubscription();
  if (!sub) return null;

  const now = Date.now();
  sub.currentPeriodStart = now;
  sub.currentPeriodEnd = now + 30 * 24 * 60 * 60 * 1000;
  sub.paymentTxHash = paymentTxHash;
  sub.status = "active";

  localStorage.setItem(STORAGE_KEYS.subscription, JSON.stringify(sub));

  // Create invoice for new period
  const plan = PLANS[sub.tier];
  const usage = getCurrentUsage();
  createInvoice(sub, plan, usage?.verifications || 0);

  return sub;
}

export function cancelSubscription(): void {
  const sub = getSubscription();
  if (!sub) return;
  sub.status = "cancelled";
  localStorage.setItem(STORAGE_KEYS.subscription, JSON.stringify(sub));
}

// ─── Usage Tracking ───

export function getCurrentUsage(): UsageRecord | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEYS.usage) || "[]") as UsageRecord[];
    const month = getCurrentMonth();
    return all.find(u => u.month === month) || null;
  } catch { return null; }
}

export function getAllUsage(): UsageRecord[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.usage) || "[]") as UsageRecord[];
  } catch { return []; }
}

export function recordVerification(success: boolean): UsageRecord {
  const all = getAllUsage();
  const month = getCurrentMonth();
  let current = all.find(u => u.month === month);

  if (!current) {
    current = { month, verifications: 0, successfulVerifications: 0, failedVerifications: 0 };
    all.push(current);
  }

  current.verifications++;
  if (success) current.successfulVerifications++;
  else current.failedVerifications++;

  localStorage.setItem(STORAGE_KEYS.usage, JSON.stringify(all));
  return current;
}

// ─── Invoices ───

function createInvoice(sub: Subscription, plan: EnterprisePlan, verificationsUsed: number): Invoice {
  const month = getCurrentMonth();
  const hashAmount = plan.hashMonthly;
  const usdEquivalent = hashAmount * 0.01; // 1 HASH ≈ $0.01 estimate
  const netAmount = usdEquivalent;
  const taxRate = sub.companyVatId ? 0 : 0.19; // 19% VAT if no VAT ID
  const taxAmount = +(netAmount * taxRate).toFixed(2);
  const grossAmount = +(netAmount + taxAmount).toFixed(2);

  const invoice: Invoice = {
    id: generateInvoiceId(month),
    month,
    issuedAt: Date.now(),
    tier: sub.tier,
    companyName: sub.companyName,
    companyEmail: sub.companyEmail,
    companyAddress: sub.companyAddress,
    companyVatId: sub.companyVatId,
    hashAmount,
    usdEquivalent,
    verificationsUsed,
    verificationLimit: plan.verificationLimit,
    netAmount,
    taxRate,
    taxAmount,
    grossAmount,
    paymentTxHash: sub.paymentTxHash,
    status: "paid",
  };

  const all = getAllInvoices();
  all.unshift(invoice);
  localStorage.setItem(STORAGE_KEYS.invoices, JSON.stringify(all));
  return invoice;
}

export function getAllInvoices(): Invoice[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.invoices) || "[]") as Invoice[];
  } catch { return []; }
}

export function getDaysRemaining(sub: Subscription): number {
  return Math.max(0, Math.ceil((sub.currentPeriodEnd - Date.now()) / (24 * 60 * 60 * 1000)));
}

export function getUsagePercentage(sub: Subscription, usage: UsageRecord | null): number {
  const plan = PLANS[sub.tier];
  if (plan.verificationLimit === 0) return 0; // unlimited
  const used = usage?.verifications || 0;
  return Math.min(100, (used / plan.verificationLimit) * 100);
}

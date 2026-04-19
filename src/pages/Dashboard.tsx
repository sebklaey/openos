import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Copy, Plus, Trash2, Eye, EyeOff, LogOut, CreditCard, Check, Wallet as WalletIcon, Loader2, ExternalLink } from "lucide-react";
import PageLayout from "@/components/PageLayout";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { useSubscription } from "@/hooks/useSubscription";
import { clearDeveloperSession } from "@/lib/gasless-text";
import { TREASURY_ADDRESS } from "@/lib/usdc-payments";
import { transferOshash, OSHASH_TOKEN } from "@/lib/oshash-transfer";
import { getOshashQuote, getOshashPriceUsd } from "@/lib/oshash-pricing";
import { toast as sonnerToast } from "sonner";

interface Tier {
  id: string;
  calls: string;
  priceUsd: number;
  productId: string | null;
  note: string;
}

const TIERS: Tier[] = [
  { id: "free",                  calls: "0 – 1,000",         priceUsd: 0,     productId: null,                    note: "Perfect for testing & getting started" },
  { id: "starter",               calls: "Up to 10,000",      priceUsd: 99,    productId: "starter_api",           note: "Starter API" },
  { id: "business",              calls: "Up to 100,000",     priceUsd: 799,   productId: "business_api",          note: "Business API" },
  { id: "enterprise_growth",     calls: "Up to 1,000,000",   priceUsd: 3999,  productId: "enterprise_growth",     note: "Enterprise Growth" },
  { id: "enterprise_scale",      calls: "Up to 10,000,000", priceUsd: 15999, productId: "enterprise_scale",      note: "Enterprise Scale" },
  { id: "enterprise_unlimited",  calls: "Unlimited",         priceUsd: 79999, productId: "enterprise_unlimited",  note: "Enterprise Unlimited · Dedicated cluster" },
];

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  is_active: boolean;
  last_used_at: string | null;
  created_at: string;
}

interface CreditTransaction {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  created_at: string;
}

interface VerificationLog {
  id: string;
  result: string;
  rounds_matched: number;
  rounds_total: number;
  created_at: string;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [tab, setTab] = useState<"keys" | "usage" | "credits" | "subscription">("keys");
  const { isActive, tier, tierLabel, verificationLimit, status, periodEnd, cancelAtPeriodEnd, loading: subLoading } = useSubscription();
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [walletProvider, setWalletProvider] = useState<any>(null);
  const [oshashPrice, setOshashPrice] = useState<number | null>(null);
  const [payingTier, setPayingTier] = useState<string | null>(null);
  const [receipts, setReceipts] = useState<Record<string, { txHash: string; oshash: number; expiresAt: string }>>({});

  const resetDeveloperData = useCallback(() => {
    setApiKeys([]);
    setBalance(0);
    setTransactions([]);
    setLogs([]);
  }, []);

  // Show subscription tab on checkout success
  useEffect(() => {
    if (searchParams.get("checkout") === "success") {
      setTab("subscription");
      toast({ title: "Checkout complete!", description: "Your subscription is being activated." });
    }
  }, [searchParams, toast]);

  const loadData = useCallback(async () => {
    const { data: keys } = await supabase.from("api_keys").select("*").order("created_at", { ascending: false });
    if (keys) setApiKeys(keys as ApiKey[]);

    const { data: bal } = await supabase.from("credit_balances").select("balance").single();
    if (bal) setBalance(bal.balance);

    const { data: txns } = await supabase.from("credit_transactions").select("*").order("created_at", { ascending: false }).limit(50);
    if (txns) setTransactions(txns as CreditTransaction[]);

    const { data: vlogs } = await supabase.from("verification_logs").select("*").order("created_at", { ascending: false }).limit(50);
    if (vlogs) setLogs(vlogs as VerificationLog[]);
  }, []);

  useEffect(() => {
    let isMounted = true;

    const applyUser = (nextUser: any | null) => {
      if (!isMounted) return;

      setUser(nextUser);

      if (nextUser) {
        void loadData();
        return;
      }

      resetDeveloperData();
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      applyUser(session?.user ?? null);
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      applyUser(user ?? null);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadData, resetDeveloperData]);

  const createApiKey = async () => {
    if (!user) return;
    const raw = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const fullKey = `osk_${raw}`;
    const prefix = fullKey.slice(0, 12) + "...";
    const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fullKey));
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const keyHash = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

    const { error } = await supabase.from("api_keys").insert({
      user_id: user.id,
      name: newKeyName || "Default",
      key_prefix: prefix,
      key_hash: keyHash,
    });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setCreatedKey(fullKey);
      setNewKeyName("");
      loadData();
      toast({ title: "API Key created", description: "Copy it now — it won't be shown again." });
    }
  };

  const deleteKey = async (id: string) => {
    await supabase.from("api_keys").delete().eq("id", id);
    loadData();
  };

  const toggleKey = async (id: string, active: boolean) => {
    await supabase.from("api_keys").update({ is_active: !active }).eq("id", id);
    loadData();
  };

  const signOut = async () => {
    clearDeveloperSession();
    await supabase.auth.signOut();
    resetDeveloperData();
    navigate("/developer");
  };

  // Live OSHASH price (refresh every 60s)
  useEffect(() => {
    let alive = true;
    const load = () => getOshashPriceUsd(true).then((p) => alive && setOshashPrice(p)).catch(() => {});
    load();
    const t = setInterval(load, 60_000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  // Auto-detect injected wallet
  useEffect(() => {
    const eth: any = (window as any).ethereum;
    if (!eth) return;
    eth.request({ method: "eth_accounts" }).then((accs: string[]) => {
      if (accs?.[0]) {
        setWalletAddress(accs[0]);
        setWalletProvider(eth);
      }
    }).catch(() => {});
  }, []);

  const connectWallet = useCallback(async () => {
    const eth: any = (window as any).ethereum;
    if (!eth) {
      sonnerToast.error("No wallet detected", { description: "Install Rabby, MetaMask or Coinbase Wallet — or use a wallet browser." });
      return;
    }
    try {
      const accs: string[] = await eth.request({ method: "eth_requestAccounts" });
      if (!accs?.[0]) throw new Error("No account returned");
      setWalletAddress(accs[0]);
      setWalletProvider(eth);
      sonnerToast.success("Wallet connected", { description: accs[0].slice(0, 6) + "…" + accs[0].slice(-4) });
    } catch (e: any) {
      sonnerToast.error(e?.message || "Connection failed");
    }
  }, []);

  const disconnectWallet = () => {
    setWalletAddress(null);
    setWalletProvider(null);
  };

  const handlePayOshash = async (tierId: string, priceUsd: number) => {
    if (!walletProvider || !walletAddress) {
      sonnerToast.error("Connect your wallet first");
      return;
    }
    setPayingTier(tierId);
    try {
      const quote = await getOshashQuote();
      const oshashAmount = quote.oshashFor(priceUsd);
      sonnerToast.info(`Paying ${oshashAmount} OSHASH ≈ $${priceUsd}`, { description: "Approve the transaction in your wallet…" });
      const { txHash } = await transferOshash(TREASURY_ADDRESS, oshashAmount, walletProvider);
      sonnerToast.info("Transaction sent", { description: `${txHash.slice(0, 10)}… · verifying on Base…` });
      let result: any = null;
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        const { data, error } = await supabase.functions.invoke("verify-oshash-payment", {
          body: { txHash, tierId },
        });
        if (error) { result = { success: false, error: error.message }; break; }
        if (data?.success) { result = data; break; }
        if (data?.error && !String(data.error).includes("not found")) { result = data; break; }
      }
      if (result?.success) {
        setReceipts((r) => ({ ...r, [tierId]: { txHash, oshash: result.oshashAmount, expiresAt: result.expiresAt } }));
        sonnerToast.success("Payment confirmed ✓", {
          description: `${result.oshashAmount.toFixed(4)} OSHASH ≈ $${result.paidUsd.toFixed(2)} · plan active for 30 days`,
          duration: 10000,
        });
      } else {
        sonnerToast.error("Verification failed", {
          description: `${result?.error || "Unknown"} · TxHash: ${txHash.slice(0, 12)}…`,
          duration: 15000,
        });
      }
    } catch (err: any) {
      sonnerToast.error("Payment failed", { description: err?.shortMessage || err?.message || "Unknown error" });
    } finally {
      setPayingTier(null);
    }
  };

  const oshashFor = (usd: number) => oshashPrice ? Math.ceil((usd / oshashPrice) * 10000) / 10000 : null;

  const handleManageSubscription = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase.functions.invoke("customer-portal", {
        body: { environment: "live" },
      });
      if (error) throw error;
      if (data?.url) {
        window.open(data.url, "_blank");
      }
    } catch (err: any) {
      toast({ title: "Error", description: err.message || "Could not open portal", variant: "destructive" });
    }
  };

  const tabStyle = (t: string) =>
    `px-4 py-2 text-xs font-mono font-semibold rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"}`;

  return (
    <>
      <PaymentTestModeBanner />
      <PageLayout title="Developer Dashboard" maxWidth="max-w-4xl" backTo="/developer" backLabel="← Developer">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="font-mono text-[10px] px-2 py-1 rounded-lg bg-secondary text-secondary-foreground">
              {balance} Credits
            </div>
            {isActive && (
              <div className="font-mono text-[10px] px-2 py-1 rounded-lg flex items-center gap-1.5" style={{
                background: "hsl(var(--bloom-cyan) / 0.1)",
                color: "hsl(var(--bloom-cyan))",
                border: "1px solid hsl(var(--bloom-cyan) / 0.3)",
              }}>
                <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                {tierLabel}
              </div>
            )}
          </div>
          <button onClick={signOut} className="text-muted-foreground hover:text-foreground transition-colors">
            <LogOut size={14} />
          </button>
        </div>

        <div>
          {/* Tabs */}
          <div className="flex gap-2 mb-6 flex-wrap">
            <button className={tabStyle("keys")} onClick={() => setTab("keys")}>API Keys</button>
            <button className={tabStyle("usage")} onClick={() => setTab("usage")}>Usage Logs</button>
            <button className={tabStyle("credits")} onClick={() => setTab("credits")}>Usage & Credits</button>
            <button className={tabStyle("subscription")} onClick={() => setTab("subscription")}>
              <span className="flex items-center gap-1.5">
                <CreditCard size={12} /> Subscription
              </span>
            </button>
          </div>

          {/* ═══ SUBSCRIPTION TAB ═══ */}
          {tab === "subscription" && (
            <div className="space-y-4">
              {/* Current Plan */}
              <div className="rounded-xl border p-6" style={{
                background: "hsl(var(--card))",
                borderColor: isActive ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
              }}>
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-4">Current Plan</h3>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-orbitron text-2xl font-bold" style={{ color: "hsl(var(--foreground))" }}>
                      {tierLabel}
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground mt-1">
                      {verificationLimit === Infinity ? "Unlimited" : verificationLimit.toLocaleString()} verifications/month
                    </div>
                  </div>
                  <div className="text-right">
                    {status && (
                      <span className={`font-mono text-[9px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                        ["active", "trialing"].includes(status)
                          ? "bg-accent/20 text-accent"
                          : status === "past_due"
                            ? "bg-orange-500/20 text-orange-400"
                            : "bg-destructive/20 text-destructive"
                      }`}>{status}</span>
                    )}
                    {!isActive && !subLoading && (
                      <span className="font-mono text-[9px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider bg-secondary text-muted-foreground">
                        No active plan
                      </span>
                    )}
                  </div>
                </div>

                {periodEnd && isActive && (
                  <div className="mt-4 pt-4 border-t flex items-center justify-between" style={{ borderColor: "hsl(var(--border))" }}>
                    <div className="font-mono text-[10px] text-muted-foreground">
                      {cancelAtPeriodEnd ? (
                        <span className="text-orange-400">Cancels on {new Date(periodEnd).toLocaleDateString()}</span>
                      ) : (
                        <span>Renews on {new Date(periodEnd).toLocaleDateString()}</span>
                      )}
                    </div>
                    <button
                      onClick={handleManageSubscription}
                      className="font-mono text-[9px] font-bold px-3 py-1.5 rounded-lg border transition-all hover:bg-secondary/50"
                      style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }}
                    >
                      Manage Subscription
                    </button>
                  </div>
                )}
              </div>

              {/* OSHASH wallet pay (same flow as /developer & /enterprise) */}
              <div className="rounded-xl border p-6 space-y-4" style={{
                background: "hsl(var(--card))", borderColor: "hsl(var(--border))",
              }}>
                <div className="text-center space-y-2">
                  <h3 className="font-orbitron text-lg font-bold" style={{ color: "hsl(var(--foreground))" }}>One Plan. Scales With You.</h3>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    Start free. Pay only what you need. All payments in OSHASH on Base — at the live market price.
                  </p>
                  <p className="font-mono text-[11px] font-semibold" style={{ color: "hsl(var(--bloom-pink))" }}>🌱 1,000 Verifications/Month FREE</p>
                  <div className="inline-flex items-center gap-2 mt-1 px-3 py-1.5 rounded-full" style={{
                    background: "hsl(var(--bloom-cyan) / 0.08)",
                    border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
                  }}>
                    <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      ◈ Live OSHASH price: {oshashPrice ? `$${oshashPrice.toFixed(6)}` : "loading…"} · DexScreener · Base
                    </span>
                  </div>
                </div>

                {/* Wallet connect bar */}
                <div className="rounded-xl border p-4 flex items-center justify-between gap-3 flex-wrap" style={{
                  background: "hsl(var(--background))",
                  borderColor: walletAddress ? "hsl(var(--bloom-cyan) / 0.4)" : "hsl(var(--border))",
                }}>
                  <div className="flex items-center gap-3">
                    <WalletIcon className="w-5 h-5" style={{ color: walletAddress ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))" }} />
                    <div>
                      <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>
                        {walletAddress ? "Wallet connected" : "Connect wallet to pay"}
                      </div>
                      {walletAddress && (
                        <div className="font-mono text-[10px] text-muted-foreground break-all">
                          {walletAddress.slice(0, 10)}…{walletAddress.slice(-8)}
                        </div>
                      )}
                    </div>
                  </div>
                  {walletAddress ? (
                    <button onClick={disconnectWallet} className="px-3 py-1.5 rounded-lg font-mono text-[10px] font-bold border" style={{
                      borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))",
                    }}>
                      Disconnect
                    </button>
                  ) : (
                    <button onClick={connectWallet} className="px-4 py-2 rounded-lg font-mono text-[11px] font-bold transition-all hover:scale-105" style={{
                      background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                      color: "hsl(var(--bloom-dark))",
                    }}>
                      Connect Wallet
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {TIERS.map((t, i) => {
                    const isCurrentTier = isActive && t.productId && (
                      (t.productId === "starter_api" && tier === "starter") ||
                      (t.productId === "business_api" && tier === "business") ||
                      (t.productId === "enterprise_growth" && tier === "enterprise_growth") ||
                      (t.productId === "enterprise_scale" && tier === "enterprise_scale") ||
                      (t.productId === "enterprise_unlimited" && tier === "enterprise_unlimited")
                    );
                    const isFree = t.priceUsd === 0;
                    const isFreeActive = !isActive && isFree;
                    const oshash = !isFree ? oshashFor(t.priceUsd) : 0;
                    const receipt = receipts[t.id];
                    return (
                      <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border gap-3 flex-wrap" style={{
                        borderColor: isCurrentTier ? "hsl(var(--bloom-cyan) / 0.5)" : isFree ? "hsl(var(--bloom-pink) / 0.4)" : "hsl(var(--border))",
                        background: isCurrentTier ? "hsl(var(--bloom-cyan) / 0.08)" : isFree ? "hsl(var(--bloom-pink) / 0.05)" : "transparent",
                      }}>
                        <div className="min-w-0">
                          <span className="font-orbitron text-xs font-bold" style={{ color: "hsl(var(--foreground))" }}>{t.calls}</span>
                          <span className="font-mono text-[9px] text-muted-foreground ml-1.5">Calls/Month</span>
                          <div className="font-mono text-[9px] text-muted-foreground">{t.note}</div>
                          {receipt && (
                            <div className="font-mono text-[9px] mt-0.5" style={{ color: "hsl(var(--bloom-cyan))" }}>
                              ✓ Active · tx {receipt.txHash.slice(0, 10)}…
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="font-orbitron text-sm font-black" style={{
                              color: isFree ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
                            }}>
                              {isFree ? "Free" : `$${t.priceUsd.toLocaleString()}`}
                            </span>
                            {!isFree && (
                              <div className="font-mono text-[9px] text-muted-foreground">
                                {oshash
                                  ? `${oshash.toLocaleString(undefined, { maximumFractionDigits: 4 })} OSHASH @ live`
                                  : "paid in OSHASH @ live"}
                              </div>
                            )}
                          </div>
                          {isCurrentTier ? (
                            <span className="font-mono text-[8px] px-2 py-1 rounded-full font-bold uppercase tracking-wider bg-accent/20 text-accent">Current</span>
                          ) : isFreeActive ? (
                            <span className="font-mono text-[8px] px-2 py-1 rounded-full font-bold uppercase tracking-wider bg-accent/20 text-accent">Active</span>
                          ) : !isFree ? (
                            <button
                              onClick={() => handlePayOshash(t.id, t.priceUsd)}
                              disabled={payingTier !== null || !walletAddress || !oshashPrice}
                              className="px-3 py-1.5 rounded-lg font-mono text-[10px] font-bold transition-all hover:scale-105 disabled:opacity-50 disabled:hover:scale-100 whitespace-nowrap"
                              style={{
                                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                                color: "hsl(var(--bloom-dark))",
                              }}
                            >
                              {payingTier === t.id ? (
                                <span className="flex items-center gap-1"><Loader2 className="w-3 h-3 animate-spin" /> Paying…</span>
                              ) : !walletAddress ? "Connect Wallet" : "Pay OSHASH"}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Treasury info */}
                <div className="p-3 rounded-lg border text-center" style={{
                  borderColor: "hsl(var(--border))",
                  background: "hsl(var(--bloom-cyan) / 0.03)",
                }}>
                  <p className="font-mono text-[9px] text-muted-foreground">
                    Treasury: <span className="font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>{TREASURY_ADDRESS}</span>
                  </p>
                  <p className="font-mono text-[9px] text-muted-foreground mt-0.5">
                    Token: <span className="font-bold">{OSHASH_TOKEN}</span>
                  </p>
                  <a
                    href={`https://basescan.org/address/${TREASURY_ADDRESS}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-[9px] mt-1 hover:underline"
                    style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}
                  >
                    Verify on BaseScan <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>

                <div className="pt-4 border-t" style={{ borderColor: "hsl(var(--border))" }}>
                  <p className="font-mono text-[9px] font-semibold text-center text-muted-foreground mb-3">All features included in every tier</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {["EDNA SDK included", "Verify-Chain API", "Human Proof Seal", "On-Chain Anchoring", "Analytics Dashboard", "Sandbox Environment", "Unlimited Domains", "REST API", "Webhooks (coming)"].map((f) => (
                      <div key={f} className="flex items-center gap-1">
                        <Check size={10} className="text-accent shrink-0" />
                        <span className="font-mono text-[8px] text-muted-foreground">{f}</span>
                      </div>
                    ))}
                  </div>
                  <p className="font-mono text-[8px] text-center text-muted-foreground mt-3">
                    You only pay for volume — not for functionality.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* API Keys Tab */}
          {tab === "keys" && (
            <div className="space-y-4">
              {createdKey && (
                <div className="rounded-xl border border-accent/30 p-4" style={{ background: "hsl(var(--accent) / 0.1)" }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-[10px] font-bold text-accent uppercase tracking-wider">New API Key — Copy Now</span>
                    <button onClick={() => setCreatedKey(null)} className="text-muted-foreground hover:text-foreground text-xs">✕</button>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 font-mono text-xs bg-background rounded px-3 py-2 border border-border/40 break-all">
                      {showKey ? createdKey : createdKey.slice(0, 12) + "•".repeat(40)}
                    </code>
                    <button onClick={() => setShowKey(!showKey)} className="text-muted-foreground hover:text-foreground">
                      {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(createdKey); toast({ title: "Copied!" }); }}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-border/60 p-4" style={{ background: "hsl(var(--card))" }}>
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-3">Create New Key</h3>
                <div className="flex gap-2">
                  <input
                    value={newKeyName}
                    onChange={e => setNewKeyName(e.target.value)}
                    placeholder="Key name (e.g. Production)"
                    className="flex-1 rounded-lg border border-border/60 bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    onClick={createApiKey}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-mono text-xs font-semibold hover:opacity-90 transition-all"
                  >
                    <Plus size={12} /> Create
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-border/60 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
                <div className="px-4 py-3 border-b border-border/40">
                  <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Your API Keys</h3>
                </div>
                {apiKeys.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-muted-foreground">No API keys yet</div>
                ) : (
                  <div className="divide-y divide-border/30">
                    {apiKeys.map(key => (
                      <div key={key.id} className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-foreground">{key.name}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">{key.key_prefix}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${key.is_active ? "bg-accent/20 text-accent" : "bg-destructive/20 text-destructive"}`}>
                            {key.is_active ? "Active" : "Disabled"}
                          </span>
                          <button onClick={() => toggleKey(key.id, key.is_active)} className="text-muted-foreground hover:text-foreground text-xs">
                            {key.is_active ? "Disable" : "Enable"}
                          </button>
                          <button onClick={() => deleteKey(key.id)} className="text-destructive/70 hover:text-destructive">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-border/60 p-4" style={{ background: "hsl(var(--card))" }}>
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-3">Quick Integration</h3>
                <pre className="font-mono text-[10px] text-muted-foreground bg-background rounded-lg p-4 overflow-x-auto border border-border/30">
{`<!-- Add to your website -->
<script src="https://openos.lovable.app/edna.js"></script>
<script>
  OpenOS.verify({
    apiKey: "YOUR_API_KEY",
    onVerified: (result) => {
      console.log("Human verified!", result);
      // result.verified = true/false
      // result.matchCount = 20/24
      // result.humanId = "HX-A7F3..."
    },
    onError: (err) => console.error(err)
  });
</script>`}
                </pre>
              </div>
            </div>
          )}

          {/* Usage Logs Tab */}
          {tab === "usage" && (
            <div className="rounded-xl border border-border/60 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
              <div className="px-4 py-3 border-b border-border/40">
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Verification Logs</h3>
              </div>
              {logs.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">No verifications yet</div>
              ) : (
                <div className="divide-y divide-border/30">
                  {logs.map(log => (
                    <div key={log.id} className="px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full ${log.result === "verified" ? "bg-accent/20 text-accent" : "bg-destructive/20 text-destructive"}`}>
                          {log.result}
                        </span>
                        <span className="font-mono text-[10px] text-muted-foreground">
                          {log.rounds_matched}/{log.rounds_total} rounds
                        </span>
                      </div>
                      <span className="font-mono text-[9px] text-muted-foreground">
                        {new Date(log.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Credits Tab */}
          {tab === "credits" && (
            <div className="space-y-4">
              {/* Monthly Usage Meter */}
              <div className="rounded-xl border border-border/60 p-6" style={{ background: "hsl(var(--card))" }}>
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-4">Monthly API Usage</h3>
                <div className="flex items-end justify-between mb-2">
                  <div className="font-orbitron text-3xl font-bold text-foreground">
                    {logs.length.toLocaleString()}
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground text-right">
                    of {verificationLimit === Infinity ? "∞" : verificationLimit.toLocaleString()} calls
                  </div>
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--border))" }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${verificationLimit === Infinity ? 5 : Math.min(100, (logs.length / verificationLimit) * 100)}%`,
                      background: verificationLimit !== Infinity && logs.length / verificationLimit > 0.9
                        ? "hsl(var(--destructive))"
                        : "linear-gradient(90deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-pink)))",
                    }}
                  />
                </div>
                <div className="flex items-center justify-between mt-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full" style={{ background: "hsl(var(--accent) / 0.15)" }}>
                    <div className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                    <span className="font-mono text-[9px] font-bold text-accent uppercase tracking-wider">
                      {tierLabel} — {verificationLimit === Infinity ? "Unlimited" : verificationLimit.toLocaleString()}/mo
                    </span>
                  </div>
                  {!isActive && (
                    <button
                      onClick={() => setTab("subscription")}
                      className="font-mono text-[9px] font-bold px-3 py-1 rounded-lg transition-all hover:opacity-90"
                      style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
                    >
                      Upgrade
                    </button>
                  )}
                </div>
              </div>

              {/* Bonus Credits */}
              <div className="rounded-xl border border-border/60 p-6 text-center" style={{ background: "hsl(var(--card))" }}>
                <div className="font-orbitron text-4xl font-bold text-foreground mb-2">{balance}</div>
                <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">Bonus Credits</div>
                <p className="font-mono text-[9px] text-muted-foreground mt-2">
                  Bonus credits from account creation. Used as fallback when monthly plan limit is reached.
                </p>
              </div>

              <div className="rounded-xl border border-border/60 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
                <div className="px-4 py-3 border-b border-border/40">
                  <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Transaction History</h3>
                </div>
                {transactions.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-muted-foreground">No transactions yet</div>
                ) : (
                  <div className="divide-y divide-border/30">
                    {transactions.map(tx => (
                      <div key={tx.id} className="px-4 py-3 flex items-center justify-between">
                        <div>
                          <span className={`font-mono text-sm font-semibold ${tx.amount > 0 ? "text-accent" : "text-destructive"}`}>
                            {tx.amount > 0 ? "+" : ""}{tx.amount}
                          </span>
                          <span className="text-xs text-muted-foreground ml-2">{tx.description || tx.type}</span>
                        </div>
                        <span className="font-mono text-[9px] text-muted-foreground">
                          {new Date(tx.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </PageLayout>
    </>
  );
}

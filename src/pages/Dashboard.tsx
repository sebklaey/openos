import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Copy, Plus, Trash2, Eye, EyeOff, LogOut } from "lucide-react";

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
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [logs, setLogs] = useState<VerificationLog[]>([]);
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [tab, setTab] = useState<"keys" | "usage" | "credits">("keys");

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
    supabase.auth.onAuthStateChange((_, session) => {
      if (!session) navigate("/auth");
      else {
        setUser(session.user);
        loadData();
      }
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) navigate("/auth");
      else {
        setUser(session.user);
        loadData();
      }
    });
  }, [navigate, loadData]);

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
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const tabStyle = (t: string) =>
    `px-4 py-2 text-xs font-mono font-semibold rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto max-w-4xl flex items-center justify-between px-4 py-3">
          <div>
            <div className="text-[11px] font-medium tracking-wide text-muted-foreground">OpenOS</div>
            <div className="text-sm font-semibold tracking-wide text-foreground">Developer Dashboard</div>
          </div>
          <div className="flex items-center gap-3">
            <div className="font-mono text-[10px] px-2 py-1 rounded-lg bg-secondary text-secondary-foreground">
              {balance} Credits
            </div>
            <button onClick={() => navigate("/")} className="text-[10px] font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50">
              Home
            </button>
            <button onClick={signOut} className="text-muted-foreground hover:text-foreground transition-colors">
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          <button className={tabStyle("keys")} onClick={() => setTab("keys")}>API Keys</button>
          <button className={tabStyle("usage")} onClick={() => setTab("usage")}>Usage Logs</button>
          <button className={tabStyle("credits")} onClick={() => setTab("credits")}>Credits</button>
        </div>

        {/* API Keys Tab */}
        {tab === "keys" && (
          <div className="space-y-4">
            {/* Created key banner */}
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

            {/* Create key */}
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

            {/* Key list */}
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

            {/* Quick integration */}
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
            <div className="rounded-xl border border-border/60 p-6 text-center" style={{ background: "hsl(var(--card))" }}>
              <div className="font-orbitron text-4xl font-bold text-foreground mb-2">{balance}</div>
              <div className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">Verification Credits</div>
              <div className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full" style={{ background: "hsl(var(--accent) / 0.15)" }}>
                <div className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                <span className="font-mono text-[9px] font-bold text-accent uppercase tracking-wider">Beta — All API Calls Free</span>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 p-5" style={{ background: "hsl(var(--card))" }}>
              <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-4">Post-Beta Pricing</h3>
              <div className="grid gap-3">
                <div className="rounded-lg border border-border/40 p-4" style={{ background: "hsl(var(--background))" }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">🛡️</span>
                      <span className="font-mono text-xs font-bold text-foreground">Human Proof</span>
                    </div>
                    <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-accent/20 text-accent">Beta: Free</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-2">Bot-detection & human verification. Replaces CAPTCHAs.</p>
                  <div className="font-mono text-[10px] text-muted-foreground">Post-Beta: <span className="text-foreground font-semibold">Prepaid credits · Market-rate per API call</span></div>
                </div>

                <div className="rounded-lg border border-border/40 p-4" style={{ background: "hsl(var(--background))" }}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm">◈</span>
                      <span className="font-mono text-xs font-bold text-foreground">Human Identity</span>
                    </div>
                    <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">Not yet available</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-2">A+ Gold Standard identity — stronger than bank-grade KYC. Requires completed Genesis.</p>
                  <div className="font-mono text-[10px] text-muted-foreground">Post-Beta: <span className="text-foreground font-semibold">Premium pricing · Above market rate per API call</span></div>
                </div>

                <div className="rounded-lg border border-border/40 p-4 relative overflow-hidden" style={{ background: "hsl(var(--background))" }}>
                  <div className="absolute top-0 right-0 px-2 py-0.5 rounded-bl-lg text-[8px] font-mono font-bold bg-primary text-primary-foreground">PREMIUM</div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm">🔒</span>
                    <span className="font-mono text-xs font-bold text-foreground">Continuous A+ Verification</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground mb-2">Real-time continuous identity verification while browsing. Persistent live authentication throughout the entire session.</p>
                  <div className="font-mono text-[10px] text-muted-foreground">Post-Beta: <span className="text-foreground font-semibold">Highest tier · Continuous API billing</span></div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border/60 overflow-hidden" style={{ background: "hsl(var(--card))" }}>
              <div className="px-4 py-3 border-b border-border/40">
                <h3 className="font-mono text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Transaction History</h3>
              </div>
              {transactions.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted-foreground">No transactions yet — Beta: all calls free</div>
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
    </div>
  );
}

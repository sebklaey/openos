/**
 * Web4 Developer Hub — Universal Realtime
 * 
 * ALL state from Supabase DB via Realtime subscriptions.
 * Every mutation → Edge Function → DB → Realtime broadcast → all clients.
 * Zero localStorage dependency. All users see identical state.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import ThemeToggle from "@/components/ThemeToggle";
import HamburgerMenu from "@/components/HamburgerMenu";
import { useWeb4Sync } from "@/hooks/useWeb4Sync";
import { useGlobalVerification } from "@/components/GlobalVerification";

type Tab = "wallet" | "tokens" | "exchange" | "staking" | "domains" | "contracts";

export default function Web4Hub() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("wallet");
  const gv = useGlobalVerification();
  const identity = gv?.chain?.identityHash || localStorage.getItem("openos_identity_hash") || "";

  const w4 = useWeb4Sync(identity || null);

  // ── Derived state ──
  const myBalances = useMemo(() => w4.getMyBalances(), [w4.getMyBalances]);
  const myOrders = useMemo(() => w4.getMyOrders(), [w4.getMyOrders]);
  const myStakes = useMemo(() => w4.getMyStakes(), [w4.getMyStakes]);

  // ── Styles ──
  const inputCls = "w-full px-3 py-2 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary/30 outline-none";
  const btnPrimary = "w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-50";
  const btnDanger = "w-full py-2.5 rounded-lg bg-destructive text-destructive-foreground text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-50";

  const card = (children: React.ReactNode, className = "") => (
    <div className={`rounded-xl border border-border/50 bg-card p-4 space-y-3 ${className}`}>{children}</div>
  );

  const tabBtn = (t: Tab, label: string, icon: string) => (
    <button key={t} onClick={() => setTab(t)}
      className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted/50"}`}>
      <span>{icon}</span>{label}
    </button>
  );

  if (!identity) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-sm text-muted-foreground">Identity required to access Hub</p>
          <button onClick={() => navigate("/")} className={btnPrimary + " !w-auto px-6"}>Go to Identity</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 hover:bg-muted/50 active:scale-95 transition-all">← Home</button>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-foreground">Web4 Hub</h1>
              <p className="text-[9px] font-mono text-muted-foreground tracking-widest uppercase">Universal Realtime · Zero Gas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <RealtimeIndicator synced={w4.synced} tokenCount={w4.tokens.length} />
            <HamburgerMenu /><ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-5">
        {/* Live Activity Feed */}
        <LiveActivityBar log={w4.stateLog} />

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 justify-center">
          {tabBtn("wallet", "Wallet", "💎")}
          {tabBtn("tokens", "Token Factory", "🪙")}
          {tabBtn("exchange", "Exchange", "🔄")}
          {tabBtn("staking", "Staking", "🏦")}
          {tabBtn("domains", "Domains", "🌐")}
          {tabBtn("contracts", "Contracts", "📜")}
        </div>

        {/* ═══ WALLET ═══ */}
        {tab === "wallet" && (
          <WalletTab identity={identity} w4={w4} myBalances={myBalances} myStakes={myStakes} card={card} inputCls={inputCls} btnPrimary={btnPrimary} />
        )}

        {/* ═══ TOKEN FACTORY ═══ */}
        {tab === "tokens" && (
          <TokenFactoryTab identity={identity} w4={w4} card={card} inputCls={inputCls} btnPrimary={btnPrimary} />
        )}

        {/* ═══ EXCHANGE ═══ */}
        {tab === "exchange" && (
          <ExchangeTab identity={identity} w4={w4} myOrders={myOrders} card={card} inputCls={inputCls} btnPrimary={btnPrimary} btnDanger={btnDanger} />
        )}

        {/* ═══ STAKING ═══ */}
        {tab === "staking" && (
          <StakingTab identity={identity} w4={w4} myStakes={myStakes} myBalances={myBalances} card={card} inputCls={inputCls} btnPrimary={btnPrimary} btnDanger={btnDanger} />
        )}

        {/* ═══ DOMAINS ═══ */}
        {tab === "domains" && (
          <DomainsTab card={card} />
        )}

        {/* ═══ CONTRACTS ═══ */}
        {tab === "contracts" && (
          <ContractsTab card={card} />
        )}

        {/* Recent Transfers — universal live feed */}
        <RecentTransfersFeed transfers={w4.recentTransfers} />
      </main>
    </div>
  );
}

// ═══════════════════════════════════════════════════════
// SUB-COMPONENTS — All driven by useWeb4Sync state
// ═══════════════════════════════════════════════════════

function RealtimeIndicator({ synced, tokenCount }: { synced: boolean; tokenCount: number }) {
  return (
    <div className="hidden sm:flex items-center gap-1.5 text-[9px] font-mono text-muted-foreground border border-border/40 rounded-lg px-2.5 py-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${synced ? "bg-green-500 animate-pulse" : "bg-yellow-500"}`} />
      <span>{synced ? "LIVE" : "syncing"}</span>
      <span className="text-border">·</span>
      <span>{tokenCount} tokens</span>
    </div>
  );
}

function LiveActivityBar({ log }: { log: Array<{ id: string; mutation_type: string; identity_hash: string; created_at: string }> }) {
  const recent = log.slice(0, 5);
  if (recent.length === 0) return null;
  return (
    <div className="flex items-center gap-2 overflow-x-auto text-[9px] font-mono text-muted-foreground py-1">
      <span className="shrink-0 text-primary font-bold">LIVE ⚡</span>
      {recent.map(e => (
        <span key={e.id} className="shrink-0 px-2 py-0.5 rounded border border-border/30 bg-muted/20">
          {e.mutation_type} · {e.identity_hash.slice(0, 8)}… · {new Date(e.created_at).toLocaleTimeString()}
        </span>
      ))}
    </div>
  );
}

// ── WALLET TAB ──

interface TabProps {
  identity: string;
  w4: ReturnType<typeof useWeb4Sync>;
  card: (c: React.ReactNode, cls?: string) => React.ReactNode;
  inputCls: string;
  btnPrimary: string;
  btnDanger?: string;
  myBalances?: ReturnType<ReturnType<typeof useWeb4Sync>["getMyBalances"]>;
  myOrders?: ReturnType<ReturnType<typeof useWeb4Sync>["getMyOrders"]>;
  myStakes?: ReturnType<ReturnType<typeof useWeb4Sync>["getMyStakes"]>;
}

function WalletTab({ identity, w4, myBalances = [], myStakes = [], card, inputCls, btnPrimary }: TabProps) {
  const [sendSymbol, setSendSymbol] = useState("");
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sending, setSending] = useState(false);

  async function handleSend() {
    if (!sendSymbol || !sendTo || !sendAmount) return;
    setSending(true);
    try {
      await w4.transfer(sendSymbol, sendTo, Number(sendAmount));
      toast.success(`Sent ${sendAmount} ${sendSymbol}`);
      setSendTo(""); setSendAmount("");
    } catch (err: any) {
      toast.error(err.message);
    }
    setSending(false);
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Wallet Info */}
      {card(<>
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-lg">💎</div>
          <div className="flex-1 min-w-0">
            <h3 className="text-xs font-semibold text-foreground">Web4 Wallet</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="font-mono text-[10px] text-primary font-bold break-all">{identity.slice(0, 20)}…</span>
              <button onClick={() => { navigator.clipboard.writeText(identity); toast.success("Copied!"); }}
                className="shrink-0 text-[9px] px-2 py-0.5 rounded border border-border/40 hover:bg-muted/50 text-muted-foreground">📋</button>
            </div>
          </div>
        </div>
      </>)}

      {/* Send */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">📤 Send Tokens</h3>
        <select value={sendSymbol} onChange={e => setSendSymbol(e.target.value)} className={inputCls}>
          <option value="">Select token</option>
          {myBalances.map(b => (
            <option key={b.symbol} value={b.symbol}>{b.symbol} — {Number(b.balance).toLocaleString()}</option>
          ))}
        </select>
        <input className={inputCls} placeholder="Recipient identity hash" value={sendTo} onChange={e => setSendTo(e.target.value)} />
        <input className={inputCls} type="number" placeholder="Amount" value={sendAmount} onChange={e => setSendAmount(e.target.value)} />
        <button className={btnPrimary} disabled={sending || !sendSymbol || !sendTo || !sendAmount} onClick={handleSend}>
          {sending ? "Sending…" : "Send"}
        </button>
      </>)}

      {/* Balances */}
      {card(<>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">Token Balances</h3>
          <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-500">REALTIME</span>
        </div>
        {myBalances.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">No tokens — create one in Token Factory</p>
        ) : (
          <div className="space-y-1.5">
            {myBalances.map(b => {
              const token = w4.getTokenBySymbol(b.symbol);
              return (
                <div key={b.symbol} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/20">
                  <div>
                    <span className="text-[10px] font-bold text-foreground">🪙 {b.symbol}</span>
                    <div className="text-[8px] text-muted-foreground">
                      {token?.name || b.symbol} · supply {Number(token?.total_supply || 0).toLocaleString()} · {w4.getTotalHolders(b.symbol)} holders
                    </div>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-primary">{Number(b.balance).toLocaleString()}</span>
                </div>
              );
            })}
          </div>
        )}
      </>, "md:col-span-2")}

      {/* Staked Positions */}
      {myStakes.length > 0 && card(<>
        <h3 className="text-xs font-semibold text-foreground">🏦 Staked Positions</h3>
        <div className="space-y-1.5">
          {myStakes.map(s => (
            <div key={s.id} className="flex justify-between items-center p-2 rounded-lg bg-accent/5 border border-accent/20">
              <div>
                <span className="text-[10px] font-bold text-foreground">{s.symbol}</span>
                <div className="text-[8px] text-muted-foreground">since {new Date(s.staked_at).toLocaleDateString()}</div>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-mono font-bold text-accent">{Number(s.amount).toLocaleString()}</span>
                <div className="text-[8px] text-muted-foreground">+{Number(s.rewards_accrued).toFixed(4)}</div>
              </div>
            </div>
          ))}
        </div>
      </>, "md:col-span-2")}
    </div>
  );
}

// ── TOKEN FACTORY TAB ──

function TokenFactoryTab({ identity, w4, card, inputCls, btnPrimary }: TabProps) {
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("1000000");
  const [standard, setStandard] = useState("W20");
  const [mintable, setMintable] = useState(true);
  const [creating, setCreating] = useState(false);

  // Mint state
  const [mintSymbol, setMintSymbol] = useState("");
  const [mintAmount, setMintAmount] = useState("1000");
  const [minting, setMinting] = useState(false);

  const myTokens = w4.tokens.filter(t => t.creator === identity);

  async function handleCreate() {
    if (!name || !symbol) return;
    setCreating(true);
    try {
      await w4.createToken({
        name, symbol: symbol.toUpperCase(), standard,
        total_supply: Number(supply), mintable,
      });
      toast.success(`${symbol.toUpperCase()} created!`);
      setName(""); setSymbol(""); setSupply("1000000");
    } catch (err: any) {
      toast.error(err.message);
    }
    setCreating(false);
  }

  async function handleMint() {
    if (!mintSymbol || !mintAmount) return;
    setMinting(true);
    try {
      await w4.mint(mintSymbol, Number(mintAmount));
      toast.success(`Minted ${mintAmount} ${mintSymbol}`);
    } catch (err: any) {
      toast.error(err.message);
    }
    setMinting(false);
  }

  async function handleSeal(sym: string) {
    try {
      await w4.seal(sym);
      toast.success(`${sym} sealed — no more minting`);
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Create Token */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">🪙 Create Token</h3>
        <select value={standard} onChange={e => setStandard(e.target.value)} className={inputCls}>
          <option value="W20">W20 — Fungible</option>
          <option value="W721">W721 — NFT</option>
          <option value="W1155">W1155 — Multi-Token</option>
        </select>
        <input className={inputCls} placeholder="Token name" value={name} onChange={e => setName(e.target.value)} />
        <input className={inputCls} placeholder="Symbol (e.g. HASH)" value={symbol} onChange={e => setSymbol(e.target.value)} />
        {standard === "W20" && (
          <input className={inputCls} type="number" placeholder="Initial supply" value={supply} onChange={e => setSupply(e.target.value)} />
        )}
        <label className="flex items-center gap-2 text-[10px] text-muted-foreground">
          <input type="checkbox" checked={mintable} onChange={e => setMintable(e.target.checked)} className="rounded" />
          Mintable (can create more later)
        </label>
        <button className={btnPrimary} disabled={creating || !name || !symbol} onClick={handleCreate}>
          {creating ? "Creating…" : "Create Token"}
        </button>
      </>)}

      {/* Mint */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">⛏️ Mint Tokens</h3>
        <select value={mintSymbol} onChange={e => setMintSymbol(e.target.value)} className={inputCls}>
          <option value="">Select token</option>
          {myTokens.filter(t => t.mintable && !t.sealed).map(t => (
            <option key={t.symbol} value={t.symbol}>{t.symbol} — {t.name}</option>
          ))}
        </select>
        <input className={inputCls} type="number" placeholder="Amount" value={mintAmount} onChange={e => setMintAmount(e.target.value)} />
        <button className={btnPrimary} disabled={minting || !mintSymbol} onClick={handleMint}>
          {minting ? "Minting…" : "Mint"}
        </button>
      </>)}

      {/* All Tokens — universal realtime view */}
      {card(<>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">🌍 All Tokens (Universal)</h3>
          <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-500">REALTIME</span>
        </div>
        {w4.tokens.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">No tokens created yet</p>
        ) : (
          <div className="space-y-1.5">
            {w4.tokens.map(t => (
              <div key={t.token_id} className="p-2.5 rounded-lg bg-muted/20 border border-border/20">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold text-foreground">{t.symbol}</span>
                    <span className="text-[8px] text-muted-foreground ml-1.5">{t.standard}</span>
                    {t.sealed && <span className="text-[8px] ml-1.5 text-yellow-500">🔒 sealed</span>}
                  </div>
                  <span className="text-[10px] font-mono text-foreground">{Number(t.total_supply).toLocaleString()}</span>
                </div>
                <div className="text-[8px] text-muted-foreground mt-0.5">
                  {t.name} · {w4.getTotalHolders(t.symbol)} holders · by {t.creator.slice(0, 10)}…
                </div>
                {t.creator === identity && t.mintable && !t.sealed && (
                  <button onClick={() => handleSeal(t.symbol)}
                    className="mt-1.5 text-[8px] px-2 py-0.5 rounded border border-yellow-500/30 text-yellow-500 hover:bg-yellow-500/10">
                    🔒 Seal
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </>, "md:col-span-2")}
    </div>
  );
}

// ── EXCHANGE TAB ──

function ExchangeTab({ identity, w4, myOrders = [], card, inputCls, btnPrimary, btnDanger = "" }: TabProps) {
  const [pair, setPair] = useState("");
  const [side, setSide] = useState("buy");
  const [amount, setAmount] = useState("");
  const [price, setPrice] = useState("");
  const [placing, setPlacing] = useState(false);

  // Build available pairs from tokens
  const pairs = useMemo(() => {
    const syms = w4.tokens.map(t => t.symbol);
    const result: string[] = [];
    for (let i = 0; i < syms.length; i++) {
      for (let j = i + 1; j < syms.length; j++) {
        result.push(`${syms[i]}/${syms[j]}`);
      }
    }
    return result;
  }, [w4.tokens]);

  async function handlePlaceOrder() {
    if (!pair || !amount || !price) return;
    setPlacing(true);
    try {
      await w4.placeOrder(pair, side, Number(amount), Number(price));
      toast.success(`${side.toUpperCase()} order placed`);
      setAmount(""); setPrice("");
    } catch (err: any) {
      toast.error(err.message);
    }
    setPlacing(false);
  }

  async function handleCancel(orderId: string) {
    try {
      await w4.cancelOrder(orderId);
      toast.success("Order cancelled");
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Place Order */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">📊 Place Order</h3>
        <select value={pair} onChange={e => setPair(e.target.value)} className={inputCls}>
          <option value="">Select pair</option>
          {pairs.map(p => <option key={p} value={p}>{p}</option>)}
        </select>
        <div className="flex gap-2">
          <button onClick={() => setSide("buy")}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${side === "buy" ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"}`}>
            BUY
          </button>
          <button onClick={() => setSide("sell")}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${side === "sell" ? "bg-red-500 text-white" : "bg-muted text-muted-foreground"}`}>
            SELL
          </button>
        </div>
        <input className={inputCls} type="number" placeholder="Amount" value={amount} onChange={e => setAmount(e.target.value)} />
        <input className={inputCls} type="number" placeholder="Price" value={price} onChange={e => setPrice(e.target.value)} />
        <button className={btnPrimary} disabled={placing || !pair || !amount || !price} onClick={handlePlaceOrder}>
          {placing ? "Placing…" : `Place ${side.toUpperCase()} Order`}
        </button>
      </>)}

      {/* Order Book — all open orders from ALL users */}
      {card(<>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">📕 Order Book (All Users)</h3>
          <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-500">REALTIME</span>
        </div>
        {w4.orders.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">No open orders</p>
        ) : (
          <div className="space-y-1">
            {w4.orders.map(o => (
              <div key={o.id} className={`flex justify-between items-center p-2 rounded-lg border ${o.side === "buy" ? "bg-green-500/5 border-green-500/20" : "bg-red-500/5 border-red-500/20"}`}>
                <div>
                  <span className={`text-[10px] font-bold ${o.side === "buy" ? "text-green-500" : "text-red-500"}`}>
                    {o.side.toUpperCase()}
                  </span>
                  <span className="text-[9px] text-muted-foreground ml-1.5">{o.pair}</span>
                </div>
                <div className="text-right flex items-center gap-2">
                  <div>
                    <div className="text-[10px] font-mono text-foreground">{Number(o.amount).toLocaleString()} @ {Number(o.price)}</div>
                    <div className="text-[8px] text-muted-foreground">{o.identity_hash.slice(0, 10)}…</div>
                  </div>
                  {o.identity_hash === identity && (
                    <button onClick={() => handleCancel(o.id)} className="text-[8px] px-1.5 py-0.5 rounded border border-red-500/30 text-red-500 hover:bg-red-500/10">✕</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </>)}

      {/* My Orders */}
      {myOrders.length > 0 && card(<>
        <h3 className="text-xs font-semibold text-foreground">📋 My Open Orders</h3>
        <div className="space-y-1">
          {myOrders.map(o => (
            <div key={o.id} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/20">
              <div>
                <span className={`text-[10px] font-bold ${o.side === "buy" ? "text-green-500" : "text-red-500"}`}>{o.side.toUpperCase()}</span>
                <span className="text-[9px] text-muted-foreground ml-1"> {o.pair}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono">{Number(o.amount)} @ {Number(o.price)}</span>
                <button onClick={() => handleCancel(o.id)} className="text-[8px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-500 hover:bg-red-500/20">Cancel</button>
              </div>
            </div>
          ))}
        </div>
      </>, "md:col-span-2")}
    </div>
  );
}

// ── STAKING TAB ──

function StakingTab({ identity, w4, myStakes = [], myBalances = [], card, inputCls, btnPrimary, btnDanger = "" }: TabProps) {
  const [stakeSymbol, setStakeSymbol] = useState("");
  const [stakeAmount, setStakeAmount] = useState("");
  const [staking, setStaking] = useState(false);

  async function handleStake() {
    if (!stakeSymbol || !stakeAmount) return;
    setStaking(true);
    try {
      await w4.stake(stakeSymbol, Number(stakeAmount));
      toast.success(`Staked ${stakeAmount} ${stakeSymbol}`);
      setStakeAmount("");
    } catch (err: any) {
      toast.error(err.message);
    }
    setStaking(false);
  }

  async function handleUnstake(stakeId: string, symbol: string, amount: number) {
    try {
      await w4.unstake(stakeId);
      toast.success(`Unstaked ${amount} ${symbol}`);
    } catch (err: any) {
      toast.error(err.message);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Stake */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">🏦 Stake Tokens</h3>
        <select value={stakeSymbol} onChange={e => setStakeSymbol(e.target.value)} className={inputCls}>
          <option value="">Select token</option>
          {myBalances.map(b => (
            <option key={b.symbol} value={b.symbol}>{b.symbol} — {Number(b.balance).toLocaleString()} available</option>
          ))}
        </select>
        <input className={inputCls} type="number" placeholder="Amount to stake" value={stakeAmount} onChange={e => setStakeAmount(e.target.value)} />
        <button className={btnPrimary} disabled={staking || !stakeSymbol || !stakeAmount} onClick={handleStake}>
          {staking ? "Staking…" : "Stake"}
        </button>
      </>)}

      {/* My Stakes */}
      {card(<>
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold text-foreground">📊 My Staking Positions</h3>
          <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-500">REALTIME</span>
        </div>
        {myStakes.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">No staking positions</p>
        ) : (
          <div className="space-y-1.5">
            {myStakes.map(s => (
              <div key={s.id} className="p-2.5 rounded-lg bg-accent/5 border border-accent/20">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold text-foreground">{s.symbol}</span>
                    <div className="text-[8px] text-muted-foreground">since {new Date(s.staked_at).toLocaleDateString()}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono font-bold text-accent">{Number(s.amount).toLocaleString()}</span>
                    <div className="text-[8px] text-green-500">+{Number(s.rewards_accrued).toFixed(4)} rewards</div>
                  </div>
                </div>
                <button onClick={() => handleUnstake(s.id, s.symbol, Number(s.amount))}
                  className="mt-2 w-full py-1.5 rounded-lg bg-destructive/10 text-destructive text-[10px] font-semibold hover:bg-destructive/20 transition-all">
                  Unstake
                </button>
              </div>
            ))}
          </div>
        )}
      </>)}

      {/* Global Staking Stats */}
      {card(<>
        <h3 className="text-xs font-semibold text-foreground">🌍 Global Staking</h3>
        {w4.stakes.length === 0 ? (
          <p className="text-[10px] text-muted-foreground italic">No staking activity yet</p>
        ) : (
          <div className="space-y-1">
            {Object.entries(
              w4.stakes.reduce<Record<string, { total: number; stakers: number }>>((acc, s) => {
                if (!acc[s.symbol]) acc[s.symbol] = { total: 0, stakers: 0 };
                acc[s.symbol].total += Number(s.amount);
                acc[s.symbol].stakers += 1;
                return acc;
              }, {})
            ).map(([sym, data]) => (
              <div key={sym} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/20">
                <span className="text-[10px] font-bold text-foreground">{sym}</span>
                <div className="text-right">
                  <span className="text-[10px] font-mono text-foreground">{data.total.toLocaleString()} staked</span>
                  <div className="text-[8px] text-muted-foreground">{data.stakers} staker{data.stakers > 1 ? "s" : ""}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </>, "md:col-span-2")}
    </div>
  );
}

// ── DOMAINS TAB (placeholder — needs DB table) ──

function DomainsTab({ card }: { card: (c: React.ReactNode, cls?: string) => React.ReactNode }) {
  return card(<>
    <h3 className="text-xs font-semibold text-foreground">🌐 .hash Domains</h3>
    <p className="text-[10px] text-muted-foreground">Domain registration coming soon — requires dedicated DB table for universal sync.</p>
  </>);
}

// ── CONTRACTS TAB (placeholder — needs DB table) ──

function ContractsTab({ card }: { card: (c: React.ReactNode, cls?: string) => React.ReactNode }) {
  return card(<>
    <h3 className="text-xs font-semibold text-foreground">📜 Smart Contracts</h3>
    <p className="text-[10px] text-muted-foreground">Contract deployment coming soon — requires dedicated DB table for universal sync.</p>
  </>);
}

// ── RECENT TRANSFERS FEED ──

function RecentTransfersFeed({ transfers }: { transfers: Array<{ id: string; symbol: string; from_identity: string; to_identity: string; amount: number; created_at: string }> }) {
  if (transfers.length === 0) return null;
  return (
    <div className="rounded-xl border border-border/50 bg-card p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-foreground">🔄 Live Transfers</h3>
        <span className="text-[8px] px-1.5 py-0.5 rounded bg-green-500/15 text-green-500">REALTIME</span>
      </div>
      <div className="space-y-1 max-h-48 overflow-y-auto">
        {transfers.slice(0, 20).map(tx => (
          <div key={tx.id} className="flex justify-between items-center p-1.5 rounded bg-muted/10 text-[9px] font-mono">
            <span className="text-muted-foreground">{tx.from_identity.slice(0, 8)}… → {tx.to_identity.slice(0, 8)}…</span>
            <span className="text-foreground font-bold">{Number(tx.amount).toLocaleString()} {tx.symbol}</span>
            <span className="text-muted-foreground">{new Date(tx.created_at).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

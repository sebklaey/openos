/**
 * Web4 Exchange — Real Token Trading from Signature Chain
 * 
 * Reads ALL data from the Web4 signature chain (localStorage).
 * No demo data, no hardcoded tokens. Only what exists on-chain.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useMemo } from "react";
import { AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from "recharts";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import HamburgerMenu from "@/components/HamburgerMenu";
import { toast } from "sonner";
import {
  registerHashDomain, updateDomainRecord, getRegisteredDomains,
  resolveDomain, verifyDomainOwnership,
  createPool, executeSwap, getSwapQuote, getPools,
  createStateSnapshot, getSnapshots,
  type HashDomain, type SignaturePool, type L3StateSnapshot,
} from "@/lib/web4-l3";
import { getW20Tokens, type W20Token } from "@/lib/web4-tokens";
import { getDeployedContracts } from "@/lib/web4-l2";

export default function Web4Exchange() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"pools" | "domains" | "snapshots">("pools");
  const [pools, setPools] = useState<SignaturePool[]>([]);
  const [domains, setDomains] = useState<HashDomain[]>([]);
  const [snapshots, setSnapshots] = useState<L3StateSnapshot[]>([]);
  const [w20Tokens, setW20Tokens] = useState<W20Token[]>([]);
  const [loading, setLoading] = useState(false);

  // Pool creation — from existing tokens only
  const [newTokenA, setNewTokenA] = useState("");
  const [newTokenB, setNewTokenB] = useState("");
  const [newReserveA, setNewReserveA] = useState("100");
  const [newReserveB, setNewReserveB] = useState("100");

  // Swap
  const [swapPoolId, setSwapPoolId] = useState("");
  const [swapToken, setSwapToken] = useState("");
  const [swapAmount, setSwapAmount] = useState("10");

  // Domain
  const [newDomain, setNewDomain] = useState("");
  const [recordKey, setRecordKey] = useState("website");
  const [recordValue, setRecordValue] = useState("");
  const [selectedDomain, setSelectedDomain] = useState("");

  const identity = localStorage.getItem("openos_identity_hash") || "0x0000";

  useEffect(() => {
    document.title = "Web4 Exchange — L3 Liquidity Pools & hash.domain | OpenOS";
    refresh();
    const handler = () => refresh();
    window.addEventListener("web4:change", handler);
    return () => window.removeEventListener("web4:change", handler);
  }, []);

  function refresh() {
    setPools(getPools());
    setDomains(getRegisteredDomains());
    setSnapshots(getSnapshots());
    setW20Tokens(getW20Tokens());
  }

  // Available token symbols for pool creation (only real W20 tokens)
  const availableSymbols = useMemo(() => w20Tokens.map(t => t.symbol), [w20Tokens]);

  // User balances for all tokens
  const userBalances = useMemo(() => {
    const b: Record<string, number> = {};
    w20Tokens.forEach(t => { b[t.symbol] = t.balances[identity] || 0; });
    return b;
  }, [w20Tokens, identity]);

  // Existing pool pairs to prevent duplicates
  const existingPairs = useMemo(() => 
    new Set(pools.map(p => [p.tokenA, p.tokenB].sort().join("/"))),
  [pools]);

  // Build live price charts from real swap history
  const poolChartData = useMemo(() => {
    const charts: Record<string, { time: string; price: number }[]> = {};
    pools.forEach(p => {
      const key = p.poolId;
      charts[key] = [{ time: new Date(p.createdAt).toLocaleTimeString(), price: p.reserveB / p.reserveA }];
      let rA = p.reserveA, rB = p.reserveB;
      p.swapHistory.forEach(s => {
        if (s.tokenIn === p.tokenA) { rA += s.amountIn; rB -= s.amountOut; }
        else { rB += s.amountIn; rA -= s.amountOut; }
        charts[key].push({ time: new Date(s.timestamp).toLocaleTimeString(), price: rB / rA });
      });
    });
    return charts;
  }, [pools]);

  async function handleCreatePool() {
    if (!newTokenA || !newTokenB || newTokenA === newTokenB) {
      toast.error("Wähle zwei verschiedene Tokens");
      return;
    }
    setLoading(true);
    const r = await createPool(newTokenA, newTokenB, Number(newReserveA), Number(newReserveB), identity);
    if (r.success) { toast.success(`Pool ${newTokenA}/${newTokenB} erstellt`); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleSwap() {
    if (!swapPoolId) return;
    setLoading(true);
    const r = await executeSwap(swapPoolId, identity, swapToken, Number(swapAmount));
    if (r.success && r.swap) {
      toast.success(`${r.swap.amountIn} ${r.swap.tokenIn} → ${r.swap.amountOut.toFixed(4)} ${r.swap.tokenOut}`);
      refresh();
    } else toast.error(r.error);
    setLoading(false);
  }

  async function handleRegisterDomain() {
    if (!newDomain) return;
    setLoading(true);
    const r = await registerHashDomain(newDomain, identity);
    if (r.success) { toast.success(`${r.domain!.name} registriert!`); setNewDomain(""); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleUpdateRecord() {
    if (!selectedDomain || !recordKey || !recordValue) return;
    setLoading(true);
    const r = await updateDomainRecord(selectedDomain, recordKey, recordValue, identity);
    if (r.success) { toast.success(`Record '${recordKey}' aktualisiert`); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleSnapshot() {
    setLoading(true);
    const contracts = getDeployedContracts();
    if (contracts.length === 0) { toast.error("Keine L2 Contracts für Snapshot"); setLoading(false); return; }
    const r = await createStateSnapshot(contracts.map(c => c.contractId), identity);
    if (r.success) { toast.success("L3 State Snapshot erstellt"); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  const tabClass = (t: string) =>
    `px-4 py-2 text-xs font-medium rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary/50"}`;

  const canCreatePool = newTokenA && newTokenB && newTokenA !== newTokenB && !existingPairs.has([newTokenA, newTokenB].sort().join("/"));

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95">← Home</button>
          <div className="text-sm font-semibold tracking-wide text-foreground">Web4 Exchange · L3</div>
          <div className="flex items-center gap-2"><HamburgerMenu /><ThemeToggle /></div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 space-y-6">
        {/* Layer badge */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
            <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground">L1 · Signatures</span>
            <span className="text-primary">→</span>
            <span className="px-2 py-0.5 rounded bg-muted text-muted-foreground">L2 · Contracts</span>
            <span className="text-primary">→</span>
            <span className="px-2 py-0.5 rounded bg-primary/20 text-primary font-bold border border-primary/30">L3 · Exchange</span>
          </div>
          <p className="text-xs text-muted-foreground">Alle Daten aus der Signatur-Chain — keine Demos, kein Fake</p>
        </div>

        {/* Token Overview — what actually exists */}
        {w20Tokens.length > 0 && (
          <div className="bank-card p-4">
            <div className="text-[10px] font-medium text-muted-foreground mb-2">Deine Web4 Tokens (aus Signatur-Chain)</div>
            <div className="flex flex-wrap gap-2">
              {w20Tokens.map(t => (
                <div key={t.symbol} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-muted/50 border border-border/30 text-[10px]">
                  <span className="font-semibold text-foreground">{t.symbol}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="font-mono text-primary">{(userBalances[t.symbol] || 0).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {w20Tokens.length === 0 && (
          <div className="bank-card p-5 text-center space-y-2">
            <div className="text-sm text-muted-foreground">Keine Web4 Tokens vorhanden</div>
            <p className="text-[10px] text-muted-foreground">Erstelle zuerst Tokens im <button onClick={() => navigate("/hub")} className="text-primary underline">Web4 Hub</button></p>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 justify-center">
          <button className={tabClass("pools")} onClick={() => setTab("pools")}>Liquidity Pools</button>
          <button className={tabClass("domains")} onClick={() => setTab("domains")}>hash.domain</button>
          <button className={tabClass("snapshots")} onClick={() => setTab("snapshots")}>State Snapshots</button>
        </div>

        {/* ─── POOLS TAB ─── */}
        {tab === "pools" && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Create Pool — only from existing tokens */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Pool erstellen</h3>
              <p className="text-[10px] text-muted-foreground">Constant-product AMM (x·y=k). Nur mit existierenden Web4 Tokens.</p>
              {availableSymbols.length < 2 ? (
                <div className="text-xs text-muted-foreground italic p-3 rounded-lg bg-muted/30 border border-border/30">
                  Mindestens 2 verschiedene W20 Tokens nötig. → <button onClick={() => navigate("/hub")} className="text-primary underline">Token erstellen</button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-muted-foreground">Token A</label>
                      <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={newTokenA} onChange={e => setNewTokenA(e.target.value)}>
                        <option value="">Wählen…</option>
                        {availableSymbols.filter(s => s !== newTokenB).map(s => (
                          <option key={s} value={s}>{s} (Balance: {userBalances[s] || 0})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Token B</label>
                      <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={newTokenB} onChange={e => setNewTokenB(e.target.value)}>
                        <option value="">Wählen…</option>
                        {availableSymbols.filter(s => s !== newTokenA).map(s => (
                          <option key={s} value={s}>{s} (Balance: {userBalances[s] || 0})</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Reserve A</label>
                      <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" type="number" value={newReserveA} onChange={e => setNewReserveA(e.target.value)} />
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Reserve B</label>
                      <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" type="number" value={newReserveB} onChange={e => setNewReserveB(e.target.value)} />
                    </div>
                  </div>
                  {existingPairs.has([newTokenA, newTokenB].sort().join("/")) && (
                    <div className="text-[10px] text-destructive">Pool {newTokenA}/{newTokenB} existiert bereits</div>
                  )}
                  <button disabled={loading || !canCreatePool} onClick={handleCreatePool} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                    {loading ? "Signiere…" : "Pool erstellen (Gasless)"}
                  </button>
                </>
              )}
            </div>

            {/* Swap */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Swap</h3>
              <p className="text-[10px] text-muted-foreground">Trade via Signatur-Beweis. 0.3% Fee, 0 Gas.</p>
              {pools.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Noch keine Pools — erstelle zuerst einen</p>
              ) : (
                <>
                  <div>
                    <label className="text-[10px] text-muted-foreground">Pool</label>
                    <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs"
                      value={swapPoolId}
                      onChange={e => {
                        setSwapPoolId(e.target.value);
                        const p = pools.find(p => p.poolId === e.target.value);
                        if (p) setSwapToken(p.tokenA);
                      }}>
                      <option value="">Pool wählen…</option>
                      {pools.map(p => (
                        <option key={p.poolId} value={p.poolId}>
                          {p.tokenA}/{p.tokenB} · {p.swapHistory.length} swaps
                        </option>
                      ))}
                    </select>
                  </div>
                  {swapPoolId && (() => {
                    const pool = pools.find(p => p.poolId === swapPoolId)!;
                    const quote = getSwapQuote(swapPoolId, swapToken, Number(swapAmount));
                    const tokenOutSymbol = swapToken === pool.tokenA ? pool.tokenB : pool.tokenA;
                    return (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] text-muted-foreground">Token In</label>
                            <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={swapToken} onChange={e => setSwapToken(e.target.value)}>
                              <option value={pool.tokenA}>{pool.tokenA} (Bal: {userBalances[pool.tokenA] || 0})</option>
                              <option value={pool.tokenB}>{pool.tokenB} (Bal: {userBalances[pool.tokenB] || 0})</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">Menge</label>
                            <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" type="number" value={swapAmount} onChange={e => setSwapAmount(e.target.value)} />
                          </div>
                        </div>
                        {quote && (
                          <div className="text-[10px] space-y-1 p-3 rounded-lg bg-muted/50">
                            <div className="flex justify-between"><span className="text-muted-foreground">Du erhältst:</span><span className="text-foreground font-medium">{quote.amountOut.toFixed(4)} {tokenOutSymbol}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Fee (0.3%):</span><span>{quote.fee.toFixed(4)}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Price Impact:</span><span className={quote.priceImpact > 0.05 ? "text-destructive" : ""}>{(quote.priceImpact * 100).toFixed(2)}%</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Rate:</span><span className="font-mono">{(quote.amountOut / Number(swapAmount)).toFixed(6)} {tokenOutSymbol}/{swapToken}</span></div>
                          </div>
                        )}
                        <button disabled={loading} onClick={handleSwap} className="w-full py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                          {loading ? "Signiere…" : "Swap ausführen (Gasless)"}
                        </button>
                      </>
                    );
                  })()}
                </>
              )}
            </div>

            {/* Active Pools with Live Charts */}
            {pools.length > 0 && (
              <div className="bank-card p-5 space-y-4 md:col-span-2">
                <h3 className="text-sm font-semibold text-foreground">Aktive Pools (Live aus Signatur-Chain)</h3>
                <div className="space-y-4">
                  {pools.map(p => {
                    const chartData = poolChartData[p.poolId] || [];
                    const currentPrice = p.reserveB / p.reserveA;
                    const startPrice = chartData[0]?.price || currentPrice;
                    const priceChange = startPrice > 0 ? ((currentPrice - startPrice) / startPrice) * 100 : 0;
                    return (
                      <div key={p.poolId} className="p-4 rounded-xl bg-muted/30 border border-border/30 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-semibold text-foreground">{p.tokenA}/{p.tokenB}</span>
                            <span className="ml-2 font-mono text-primary">{currentPrice.toFixed(6)}</span>
                            <span className={`ml-1.5 text-[10px] font-mono ${priceChange >= 0 ? "text-green-500" : "text-red-500"}`}>
                              {priceChange >= 0 ? "+" : ""}{priceChange.toFixed(2)}%
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">{p.swapHistory.length} swaps · {p.providers.length} LPs</span>
                        </div>
                        {chartData.length > 1 ? (
                          <div className="h-28">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                                <defs>
                                  <linearGradient id={`ex-grad-${p.poolId.slice(0,8)}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} stopOpacity={0.3} />
                                    <stop offset="100%" stopColor={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <XAxis dataKey="time" hide />
                                <Area type="monotone" dataKey="price" stroke={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} strokeWidth={1.5} fill={`url(#ex-grad-${p.poolId.slice(0,8)})`} dot={false} />
                                <Tooltip
                                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "10px" }}
                                  labelStyle={{ color: "hsl(var(--muted-foreground))", fontSize: "9px" }}
                                  formatter={(v: number) => [v.toFixed(6), "Price"]}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        ) : (
                          <div className="h-16 flex items-center justify-center text-[10px] text-muted-foreground italic border border-dashed border-border/30 rounded-lg">
                            Chart erscheint nach dem ersten Swap
                          </div>
                        )}
                        <div className="grid grid-cols-3 gap-2 text-[10px] text-muted-foreground">
                          <span>Reserve {p.tokenA}: {p.reserveA.toFixed(2)}</span>
                          <span>Reserve {p.tokenB}: {p.reserveB.toFixed(2)}</span>
                          <span>k = {p.k.toFixed(0)}</span>
                        </div>
                        <div className="text-[9px] font-mono text-muted-foreground/60 truncate">Sig: {p.creationSignature.slice(0, 32)}…</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── DOMAINS TAB ─── */}
        {tab === "domains" && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Register .hash Domain</h3>
              <p className="text-[10px] text-muted-foreground">Genesis-Signatur = Ownership Proof. Dezentraler als jedes DNS.</p>
              <div className="flex gap-2">
                <input className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" placeholder="yourname" value={newDomain} onChange={e => setNewDomain(e.target.value)} />
                <span className="flex items-center text-xs text-muted-foreground font-mono">.hash</span>
              </div>
              <button disabled={loading || !newDomain} onClick={handleRegisterDomain} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {loading ? "Signiere Genesis…" : "Domain registrieren (Free Forever)"}
              </button>
            </div>

            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Domain Record aktualisieren</h3>
              <p className="text-[10px] text-muted-foreground">Verknüpfe Daten (Website, Avatar, etc.) als signierte Records.</p>
              {domains.filter(d => d.owner === identity).length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Registriere zuerst eine Domain</p>
              ) : (
                <>
                  <select className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs" value={selectedDomain} onChange={e => setSelectedDomain(e.target.value)}>
                    <option value="">Domain wählen…</option>
                    {domains.filter(d => d.owner === identity).map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-muted-foreground">Key</label>
                      <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={recordKey} onChange={e => setRecordKey(e.target.value)}>
                        <option value="website">website</option>
                        <option value="avatar">avatar</option>
                        <option value="description">description</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Value</label>
                      <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={recordValue} onChange={e => setRecordValue(e.target.value)} />
                    </div>
                  </div>
                  <button disabled={loading || !selectedDomain} onClick={handleUpdateRecord} className="w-full py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                    {loading ? "Signiere…" : "Record aktualisieren (Signiert)"}
                  </button>
                </>
              )}
            </div>

            {domains.length > 0 && (
              <div className="bank-card p-5 space-y-3 md:col-span-2">
                <h3 className="text-sm font-semibold text-foreground">Registrierte Domains</h3>
                <div className="space-y-2">
                  {domains.map(d => {
                    const v = verifyDomainOwnership(d.name);
                    return (
                      <div key={d.name} className="p-3 rounded-lg bg-muted/30 border border-border/30 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-foreground font-mono">{d.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded ${v.valid ? "bg-green-500/20 text-green-400" : "bg-destructive/20 text-destructive"}`}>
                            {v.valid ? "✓ Verifiziert" : "✗ Ungültig"}
                          </span>
                        </div>
                        <div className="text-[10px] text-muted-foreground">Owner: {d.owner.slice(0, 16)}… · {d.records.length} records · {d.transferHistory.length} transfers</div>
                        {d.records.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {d.records.map(r => (
                              <div key={r.key} className="text-[9px] font-mono text-muted-foreground/60">{r.key}: {r.value}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ─── SNAPSHOTS TAB ─── */}
        {tab === "snapshots" && (
          <div className="space-y-6">
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">L3 State Snapshots</h3>
              <p className="text-[10px] text-muted-foreground">
                Rekursive Skalierung: Alle L2 Contract States in einen signierten Proof bündeln.
              </p>
              <button disabled={loading} onClick={handleSnapshot} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {loading ? "Erstelle Snapshot…" : "L3 Snapshot erstellen (Anchor to L1)"}
              </button>
            </div>

            {snapshots.length > 0 && (
              <div className="space-y-2">
                {snapshots.map((s, i) => (
                  <div key={s.snapshotId} className="bank-card p-4 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-foreground">Snapshot #{i + 1}</span>
                      <span className="text-[10px] text-muted-foreground">{new Date(s.createdAt).toLocaleString()}</span>
                    </div>
                    <div className="text-[10px] text-muted-foreground">{s.l2ContractIds.length} L2 Contracts gebündelt</div>
                    <div className="text-[9px] font-mono text-muted-foreground/60 truncate">State Root: {s.stateRoot.slice(0, 40)}…</div>
                    <div className="text-[9px] font-mono text-muted-foreground/60 truncate">L1 Sig: {s.signature.slice(0, 40)}…</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Architecture info */}
        <div className="bank-card p-5 space-y-3">
          <h3 className="text-sm font-semibold text-foreground">Web4 Architektur · L1 → L2 → L3</h3>
          <div className="grid grid-cols-3 gap-3 text-[10px]">
            <div className="p-3 rounded-lg bg-muted/30 border border-border/30 space-y-1">
              <div className="font-medium text-foreground">L1 · Signatur-Chain</div>
              <div className="text-muted-foreground">EIP-712 Signaturen kryptographisch verkettet. 0 Gas, 0 Kosten, offline verifizierbar.</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border border-border/30 space-y-1">
              <div className="font-medium text-foreground">L2 · SmartContract.hash</div>
              <div className="text-muted-foreground">Client-side State Machines. Jede Transition signiert. State Roots alle 10 Transitions an L1 verankert.</div>
            </div>
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 space-y-1">
              <div className="font-medium text-primary">L3 · Application Layer</div>
              <div className="text-muted-foreground">Liquidity Pools, .hash Domains, rekursive Snapshots. Gasless DeFi — nur Signaturen.</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

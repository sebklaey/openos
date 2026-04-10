/**
 * Web4 Exchange — L3 Liquidity Pools & hash.domain Registry
 * 
 * Gasless Uniswap-style AMM + decentralized domain system.
 * All operations signed via EIP-712, zero gas, zero cost.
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
import { getDeployedContracts } from "@/lib/web4-l2";

export default function Web4Exchange() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"pools" | "domains" | "snapshots">("pools");
  const [pools, setPools] = useState<SignaturePool[]>([]);
  const [domains, setDomains] = useState<HashDomain[]>([]);
  const [snapshots, setSnapshots] = useState<L3StateSnapshot[]>([]);
  const [loading, setLoading] = useState(false);

  // Pool creation
  const [newTokenA, setNewTokenA] = useState("OSHASH");
  const [newTokenB, setNewTokenB] = useState("USDC");
  const [newReserveA, setNewReserveA] = useState("1000");
  const [newReserveB, setNewReserveB] = useState("1000");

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
  }

  // Build live price charts from real swap history
  const poolChartData = useMemo(() => {
    const charts: Record<string, { time: string; price: number }[]> = {};
    pools.forEach(p => {
      const key = p.poolId;
      charts[key] = [{ time: new Date(p.createdAt).toLocaleTimeString(), price: p.reserveB / p.reserveA }];
      let rA = p.reserveA, rB = p.reserveB;
      // Replay reserves from initial state
      p.swapHistory.forEach(s => {
        if (s.tokenIn === p.tokenA) { rA += s.amountIn; rB -= s.amountOut; }
        else { rB += s.amountIn; rA -= s.amountOut; }
        charts[key].push({ time: new Date(s.timestamp).toLocaleTimeString(), price: rB / rA });
      });
    });
    return charts;
  }, [pools]);

  async function handleCreatePool() {
    setLoading(true);
    const r = await createPool(newTokenA, newTokenB, Number(newReserveA), Number(newReserveB), identity);
    if (r.success) { toast.success(`Pool ${newTokenA}/${newTokenB} created`); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleSwap() {
    if (!swapPoolId) return;
    setLoading(true);
    const r = await executeSwap(swapPoolId, identity, swapToken, Number(swapAmount));
    if (r.success && r.swap) {
      toast.success(`Swapped ${r.swap.amountIn} ${r.swap.tokenIn} → ${r.swap.amountOut.toFixed(4)} ${r.swap.tokenOut}`);
      refresh();
    } else toast.error(r.error);
    setLoading(false);
  }

  async function handleRegisterDomain() {
    if (!newDomain) return;
    setLoading(true);
    const r = await registerHashDomain(newDomain, identity);
    if (r.success) { toast.success(`${r.domain!.name} registered!`); setNewDomain(""); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleUpdateRecord() {
    if (!selectedDomain || !recordKey || !recordValue) return;
    setLoading(true);
    const r = await updateDomainRecord(selectedDomain, recordKey, recordValue, identity);
    if (r.success) { toast.success(`Record '${recordKey}' updated`); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  async function handleSnapshot() {
    setLoading(true);
    const contracts = getDeployedContracts();
    if (contracts.length === 0) { toast.error("No L2 contracts to snapshot"); setLoading(false); return; }
    const r = await createStateSnapshot(contracts.map(c => c.contractId), identity);
    if (r.success) { toast.success("L3 state snapshot created"); refresh(); }
    else toast.error(r.error);
    setLoading(false);
  }

  const tabClass = (t: string) =>
    `px-4 py-2 text-xs font-medium rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary/50"}`;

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
          <p className="text-xs text-muted-foreground">Gasless AMM pools, .hash domains, recursive state snapshots — all signature-verified, zero cost</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 justify-center">
          <button className={tabClass("pools")} onClick={() => setTab("pools")}>Liquidity Pools</button>
          <button className={tabClass("domains")} onClick={() => setTab("domains")}>hash.domain</button>
          <button className={tabClass("snapshots")} onClick={() => setTab("snapshots")}>State Snapshots</button>
        </div>

        {/* ─── POOLS TAB ─── */}
        {tab === "pools" && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Create Pool */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Create Pool</h3>
              <p className="text-[10px] text-muted-foreground">Constant-product AMM (x·y=k). Zero gas, signature-verified.</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[10px] text-muted-foreground">Token A</label>
                  <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={newTokenA} onChange={e => setNewTokenA(e.target.value)} />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">Token B</label>
                  <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={newTokenB} onChange={e => setNewTokenB(e.target.value)} />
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
              <button disabled={loading} onClick={handleCreatePool} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {loading ? "Signing…" : "Create Pool (Gasless)"}
              </button>
            </div>

            {/* Swap */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Swap</h3>
              <p className="text-[10px] text-muted-foreground">Trade tokens via signature proofs. 0.3% fee, zero gas.</p>
              {pools.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">No pools yet — create one first</p>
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
                      <option value="">Select pool…</option>
                      {pools.map(p => <option key={p.poolId} value={p.poolId}>{p.tokenA}/{p.tokenB}</option>)}
                    </select>
                  </div>
                  {swapPoolId && (() => {
                    const pool = pools.find(p => p.poolId === swapPoolId)!;
                    const quote = getSwapQuote(swapPoolId, swapToken, Number(swapAmount));
                    return (
                      <>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[10px] text-muted-foreground">Token In</label>
                            <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={swapToken} onChange={e => setSwapToken(e.target.value)}>
                              <option value={pool.tokenA}>{pool.tokenA}</option>
                              <option value={pool.tokenB}>{pool.tokenB}</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[10px] text-muted-foreground">Amount</label>
                            <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" type="number" value={swapAmount} onChange={e => setSwapAmount(e.target.value)} />
                          </div>
                        </div>
                        {quote && (
                          <div className="text-[10px] space-y-1 p-3 rounded-lg bg-muted/50">
                            <div className="flex justify-between"><span className="text-muted-foreground">You receive:</span><span className="text-foreground font-medium">{quote.amountOut.toFixed(4)} {swapToken === pool.tokenA ? pool.tokenB : pool.tokenA}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Fee (0.3%):</span><span>{quote.fee.toFixed(4)}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Price impact:</span><span className={quote.priceImpact > 0.05 ? "text-destructive" : ""}>{(quote.priceImpact * 100).toFixed(2)}%</span></div>
                          </div>
                        )}
                        <button disabled={loading} onClick={handleSwap} className="w-full py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                          {loading ? "Signing…" : "Execute Swap (Gasless)"}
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
                <h3 className="text-sm font-semibold text-foreground">Active Pools</h3>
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
                          <span className="text-[10px] text-muted-foreground">{p.swapHistory.length} swaps</span>
                        </div>
                        {chartData.length > 1 && (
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
                        )}
                        {chartData.length <= 1 && (
                          <div className="h-16 flex items-center justify-center text-[10px] text-muted-foreground italic border border-dashed border-border/30 rounded-lg">
                            Chart appears after first swap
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
            {/* Register */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Register .hash Domain</h3>
              <p className="text-[10px] text-muted-foreground">Genesis signature = ownership proof. More decentralized than any DNS.</p>
              <div className="flex gap-2">
                <input className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" placeholder="yourname" value={newDomain} onChange={e => setNewDomain(e.target.value)} />
                <span className="flex items-center text-xs text-muted-foreground font-mono">.hash</span>
              </div>
              <button disabled={loading || !newDomain} onClick={handleRegisterDomain} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {loading ? "Signing Genesis…" : "Register Domain (Free Forever)"}
              </button>
            </div>

            {/* Update Records */}
            <div className="bank-card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Update Domain Record</h3>
              <p className="text-[10px] text-muted-foreground">Attach data (website, avatar, OSHASH balance) as signed records.</p>
              {domains.filter(d => d.owner === identity).length === 0 ? (
                <p className="text-xs text-muted-foreground italic">Register a domain first</p>
              ) : (
                <>
                  <select className="w-full px-3 py-2 rounded-lg border border-border bg-background text-xs" value={selectedDomain} onChange={e => setSelectedDomain(e.target.value)}>
                    <option value="">Select domain…</option>
                    {domains.filter(d => d.owner === identity).map(d => <option key={d.name} value={d.name}>{d.name}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-muted-foreground">Key</label>
                      <select className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={recordKey} onChange={e => setRecordKey(e.target.value)}>
                        <option value="website">website</option>
                        <option value="avatar">avatar</option>
                        <option value="oshash_balance">oshash_balance</option>
                        <option value="description">description</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-muted-foreground">Value</label>
                      <input className="w-full mt-1 px-3 py-2 rounded-lg border border-border bg-background text-xs" value={recordValue} onChange={e => setRecordValue(e.target.value)} />
                    </div>
                  </div>
                  <button disabled={loading || !selectedDomain} onClick={handleUpdateRecord} className="w-full py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                    {loading ? "Signing…" : "Update Record (Signed)"}
                  </button>
                </>
              )}
            </div>

            {/* Registered Domains */}
            {domains.length > 0 && (
              <div className="bank-card p-5 space-y-3 md:col-span-2">
                <h3 className="text-sm font-semibold text-foreground">Registered Domains</h3>
                <div className="space-y-2">
                  {domains.map(d => {
                    const v = verifyDomainOwnership(d.name);
                    return (
                      <div key={d.name} className="p-3 rounded-lg bg-muted/30 border border-border/30 text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-foreground font-mono">{d.name}</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded ${v.valid ? "bg-green-500/20 text-green-400" : "bg-destructive/20 text-destructive"}`}>
                            {v.valid ? "✓ Verified" : "✗ Invalid"}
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
                Recursive scaling: bundle all L2 contract states into one signed proof. 
                Thousands of state transitions → one L1 anchor. Like recursive ZK-proofs, but gasless.
              </p>
              <button disabled={loading} onClick={handleSnapshot} className="w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-all disabled:opacity-50">
                {loading ? "Creating Snapshot…" : "Create L3 Snapshot (Anchor to L1)"}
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
                    <div className="text-[10px] text-muted-foreground">{s.l2ContractIds.length} L2 contracts bundled</div>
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
          <h3 className="text-sm font-semibold text-foreground">Web4 Architecture · L1 → L2 → L3</h3>
          <div className="grid grid-cols-3 gap-3 text-[10px]">
            <div className="p-3 rounded-lg bg-muted/30 border border-border/30 space-y-1">
              <div className="font-medium text-foreground">L1 · Signature Chain</div>
              <div className="text-muted-foreground">EIP-712 signatures linked cryptographically. Zero gas, zero cost, offline-verifiable. The immutable truth layer.</div>
            </div>
            <div className="p-3 rounded-lg bg-muted/30 border border-border/30 space-y-1">
              <div className="font-medium text-foreground">L2 · SmartContract.hash</div>
              <div className="text-muted-foreground">Client-side state machines. Every transition signed. State roots anchored to L1 every 10 transitions. No miners needed.</div>
            </div>
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 space-y-1">
              <div className="font-medium text-primary">L3 · Application Layer</div>
              <div className="text-muted-foreground">Liquidity pools, .hash domains, recursive snapshots. Users see objects, not chains. Gasless DeFi for the real world.</div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

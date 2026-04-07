/**
 * Web4 Liquidity Pool — Population-scaled bonding curve visualization & pool stats.
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import {
  calculatePoolStats,
  formatLargeNumber,
  getBondingCurvePoints,
  currentPopulation,
  type PoolStats,
} from "@/lib/web4-pool";
import {
  ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid,
} from "recharts";

type PoolTab = "overview" | "curve" | "milestones";

export default function Pool() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();
  const [tab, setTab] = useState<PoolTab>("overview");

  const totalSupply = parseFloat(chain.onChainBalance) || 0;
  const stats = useMemo(() => calculatePoolStats(totalSupply, 1), [totalSupply]);
  const pop = currentPopulation();

  // Bonding curve data — show up to 1% world adoption (1 year)
  const curveData = useMemo(() => {
    const maxSupply = pop * 0.01 * 333 * 365; // 1% world, 1 year
    return getBondingCurvePoints(maxSupply, 60);
  }, [pop]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <button onClick={() => navigate("/wallet")} className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors">
            ← Wallet
          </button>
          <div className="text-center">
            <div className="font-mono text-[8px] tracking-[5px] text-muted-foreground">WEB4 SOVEREIGN</div>
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Liquidity Pool
            </div>
          </div>
          <div className="font-mono text-[9px] px-2 py-1 rounded-lg border"
            style={{ borderColor: "hsl(var(--bloom-pink) / 0.2)", color: "hsl(var(--bloom-pink))", background: "hsl(var(--bloom-pink) / 0.08)" }}>
            🌍 {formatLargeNumber(pop)}
          </div>
        </div>

        <div className="mx-auto max-w-xl flex">
          {(["overview", "curve", "milestones"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-[10px] font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(var(--bloom-cyan))" : "transparent",
              }}>
              {t === "overview" ? "🌊 Pool" : t === "curve" ? "📈 Kurve" : "🎯 Milestones"}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 py-4 space-y-4">

        {/* ═══ OVERVIEW ═══ */}
        {tab === "overview" && (
          <div className="space-y-4">
            {/* Hero: Pool Value */}
            <div className="rounded-2xl border p-6 text-center" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.2)",
              background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.08), hsl(var(--bloom-pink) / 0.04))",
            }}>
              <div className="font-mono text-[8px] tracking-[5px] uppercase mb-1" style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
                WEB4 LIQUIDITY POOL
              </div>
              <div className="font-display text-4xl font-extrabold mb-1" style={{
                color: "hsl(var(--bloom-cyan))",
                textShadow: "0 0 40px hsl(var(--bloom-cyan) / 0.3)",
              }}>
                ${formatLargeNumber(stats.poolLiquidityUsd)}
              </div>
              <div className="font-mono text-[10px] text-muted-foreground mb-3">TOTAL VALUE LOCKED</div>

              {/* Live Population Counter */}
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border" style={{
                borderColor: "hsl(var(--bloom-pink) / 0.2)",
                background: "hsl(var(--bloom-pink) / 0.06)",
              }}>
                <div className="h-1.5 w-1.5 rounded-full animate-pulse" style={{
                  backgroundColor: "hsl(var(--bloom-pink))",
                  boxShadow: "0 0 6px hsl(var(--bloom-pink))",
                }} />
                <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-pink))" }}>
                  {pop.toLocaleString()} Menschen auf der Erde
                </span>
              </div>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "TOKEN PREIS", value: `$${stats.currentPriceUsd.toFixed(4)}`, sub: `${stats.currentPriceEth.toFixed(6)} ETH`, color: "hsl(var(--bloom-cyan))" },
                { label: "MARKET CAP", value: `$${formatLargeNumber(stats.marketCapUsd)}`, sub: `${formatLargeNumber(stats.totalSupply)} HASH`, color: "hsl(var(--bloom-pink))" },
                { label: "TÄGLICHE EMISSION", value: formatLargeNumber(stats.maxDailyEmission), sub: "wenn alle minen", color: "hsl(var(--bloom-gold))" },
                { label: "ADOPTION", value: `${stats.adoptionRate.toFixed(8)}%`, sub: `${stats.activeMiners} Miners`, color: "hsl(var(--bloom-cyan))" },
              ].map(m => (
                <div key={m.label} className="rounded-xl border p-3" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="font-mono text-[8px] tracking-wider text-muted-foreground mb-1">{m.label}</div>
                  <div className="font-mono text-sm font-bold" style={{ color: m.color }}>{m.value}</div>
                  <div className="font-mono text-[9px] text-muted-foreground">{m.sub}</div>
                </div>
              ))}
            </div>

            {/* Population Scale Explanation */}
            <div className="rounded-xl border p-4" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.15)",
              background: "hsl(var(--bloom-cyan) / 0.03)",
            }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-3" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                BONDING CURVE — BEVÖLKERUNGSSKALIERT
              </div>
              <div className="space-y-2 font-mono text-[10px] text-muted-foreground leading-relaxed">
                <p>Der Web4 Liquidity Pool nutzt eine <span style={{ color: "hsl(var(--bloom-cyan))" }}>dynamische Bonding Curve</span>, die mit der wachsenden Weltbevölkerung skaliert.</p>
                <p>Jeder Mensch kann durch biologische Interaktion <span style={{ color: "hsl(var(--bloom-pink))" }}>333 HASH/Tag</span> minen. Der Preis steigt mit jedem geminten Token.</p>
                <p>Formel: <span style={{ color: "hsl(var(--bloom-gold))" }}>Preis = 0.01 ETH + (Supply × 0.0000001 ETH)</span></p>
              </div>
            </div>

            {/* Price Projections */}
            <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-3 text-muted-foreground">PREIS-PROJEKTION BEI ADOPTION</div>
              <div className="space-y-2">
                {[
                  { label: "1% Weltbevölkerung", pop: Math.round(pop * 0.01), price: stats.priceAt1Pct },
                  { label: "10% Weltbevölkerung", pop: Math.round(pop * 0.10), price: stats.priceAt10Pct },
                  { label: "100% Weltbevölkerung", pop: pop, price: stats.priceAt100Pct },
                ].map(p => (
                  <div key={p.label} className="flex items-center justify-between py-1.5 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                    <div>
                      <div className="font-mono text-[10px] font-semibold text-foreground">{p.label}</div>
                      <div className="font-mono text-[9px] text-muted-foreground">{formatLargeNumber(p.pop)} Menschen</div>
                    </div>
                    <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>
                      ${formatLargeNumber(p.price)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ═══ BONDING CURVE ═══ */}
        {tab === "curve" && (
          <div className="space-y-4">
            <div className="rounded-2xl border p-5" style={{
              borderColor: "hsl(var(--bloom-cyan) / 0.15)",
              background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.03), transparent)",
            }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-1" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                BONDING CURVE — AMM LIQUIDITY
              </div>
              <div className="font-mono text-[9px] text-muted-foreground mb-4">
                Preis vs. Token Supply bei 1% Welt-Adoption (1 Jahr)
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={curveData} margin={{ top: 5, right: 5, bottom: 5, left: 5 }}>
                    <defs>
                      <linearGradient id="poolGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(174, 90%, 45%)" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(174, 90%, 45%)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 10%, 20%)" />
                    <XAxis
                      dataKey="supply"
                      tickFormatter={v => formatLargeNumber(v)}
                      tick={{ fontSize: 9, fill: "hsl(220, 10%, 50%)" }}
                      axisLine={{ stroke: "hsl(220, 10%, 25%)" }}
                    />
                    <YAxis
                      tickFormatter={v => `$${formatLargeNumber(v)}`}
                      tick={{ fontSize: 9, fill: "hsl(220, 10%, 50%)" }}
                      axisLine={{ stroke: "hsl(220, 10%, 25%)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "hsl(220, 20%, 8%)",
                        border: "1px solid hsl(174, 90%, 45%, 0.3)",
                        borderRadius: 8,
                        fontSize: 10,
                        fontFamily: "monospace",
                      }}
                      formatter={(value: number, name: string) => [
                        `$${formatLargeNumber(value)}`,
                        name === "priceUsd" ? "Preis" : name === "poolUsd" ? "Pool TVL" : "Market Cap"
                      ]}
                      labelFormatter={v => `Supply: ${formatLargeNumber(v as number)}`}
                    />
                    <Area type="monotone" dataKey="poolUsd" stroke="none" fill="url(#poolGrad)" />
                    <Line type="monotone" dataKey="priceUsd" stroke="hsl(174, 90%, 45%)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="mcapUsd" stroke="hsl(340, 95%, 60%)" strokeWidth={1.5} dot={false} strokeDasharray="4 2" />
                    {totalSupply > 0 && (
                      <ReferenceLine x={totalSupply} stroke="hsl(45, 95%, 55%)" strokeDasharray="3 3" label={{
                        value: "DU",
                        position: "top",
                        fill: "hsl(45, 95%, 55%)",
                        fontSize: 9,
                      }} />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>

              <div className="flex justify-center gap-4 mt-3">
                {[
                  { color: "hsl(174, 90%, 45%)", label: "Preis (USD)" },
                  { color: "hsl(340, 95%, 60%)", label: "Market Cap" },
                  { color: "hsl(174, 90%, 45%, 0.3)", label: "Pool TVL" },
                ].map(l => (
                  <div key={l.label} className="flex items-center gap-1.5">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: l.color }} />
                    <span className="font-mono text-[9px] text-muted-foreground">{l.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Curve math */}
            <div className="rounded-xl border p-4 space-y-2" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-2">BONDING CURVE MATHEMATIK</div>
              {[
                { label: "Initial Price", value: "0.01 ETH ($21.00)", desc: "Startpreis bei Supply = 0" },
                { label: "Price Step", value: "0.0000001 ETH/Token", desc: "Preisanstieg pro Token" },
                { label: "Formel", value: "P = 0.01 + S × 0.0000001", desc: "S = Total Supply" },
                { label: "Pool TVL", value: "∫₀ˢ P(x)dx", desc: "Integral der Bonding Curve" },
                { label: "Emission", value: "333 HASH/Tag/Mensch", desc: "Biologisches Mining" },
              ].map(r => (
                <div key={r.label} className="flex justify-between items-start py-1">
                  <div>
                    <div className="font-mono text-[10px] font-semibold" style={{ color: "hsl(var(--bloom-cyan))" }}>{r.label}</div>
                    <div className="font-mono text-[9px] text-muted-foreground">{r.desc}</div>
                  </div>
                  <div className="font-mono text-[10px] font-bold text-right" style={{ color: "hsl(var(--bloom-gold))" }}>{r.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ═══ MILESTONES ═══ */}
        {tab === "milestones" && (
          <div className="space-y-4">
            <div className="rounded-2xl border p-5" style={{
              borderColor: "hsl(var(--bloom-pink) / 0.15)",
              background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.04), transparent)",
            }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-4" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                ADOPTION MILESTONES — ROADMAP ZUR WELT
              </div>

              <div className="space-y-3">
                {stats.milestones.map((m, i) => {
                  const isReached = stats.totalSupply >= m.supply;
                  const isCurrent = i === 0;
                  return (
                    <div key={m.label} className="rounded-xl border p-4 transition-all" style={{
                      borderColor: isReached
                        ? "hsl(var(--bloom-cyan) / 0.3)"
                        : isCurrent
                          ? "hsl(var(--bloom-pink) / 0.3)"
                          : "hsl(var(--border))",
                      background: isReached
                        ? "hsl(var(--bloom-cyan) / 0.06)"
                        : isCurrent
                          ? "hsl(var(--bloom-pink) / 0.04)"
                          : "transparent",
                    }}>
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full" style={{
                            backgroundColor: isReached ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                            boxShadow: isReached ? "0 0 8px hsl(var(--bloom-cyan))" : "none",
                          }} />
                          <span className="font-mono text-[11px] font-bold" style={{
                            color: isReached ? "hsl(var(--bloom-cyan))" : isCurrent ? "hsl(var(--bloom-pink))" : "hsl(var(--foreground))",
                          }}>
                            {m.label}
                          </span>
                        </div>
                        <span className="font-mono text-[9px] text-muted-foreground">
                          {formatLargeNumber(m.population)} Miners
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <div className="font-mono text-[8px] text-muted-foreground">SUPPLY</div>
                          <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                            {formatLargeNumber(m.supply)}
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[8px] text-muted-foreground">PREIS</div>
                          <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>
                            ${formatLargeNumber(m.priceUsd)}
                          </div>
                        </div>
                        <div>
                          <div className="font-mono text-[8px] text-muted-foreground">MCAP</div>
                          <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
                            ${formatLargeNumber(m.marketCapUsd)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Population growth */}
            <div className="rounded-xl border p-4" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-3">BEVÖLKERUNGSWACHSTUM</div>
              <div className="space-y-2">
                {[2024, 2025, 2030, 2040, 2050].map(year => {
                  const yearPop = year === 2024 ? pop : Math.round(8_100_000_000 * Math.pow(1.0094, year - 2024));
                  const maxSupply = yearPop * 333 * 365;
                  return (
                    <div key={year} className="flex items-center justify-between py-1 border-b last:border-0" style={{ borderColor: "hsl(var(--border))" }}>
                      <div className="font-mono text-[10px] font-semibold text-foreground">{year}</div>
                      <div className="font-mono text-[10px] text-muted-foreground">{formatLargeNumber(yearPop)}</div>
                      <div className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-gold))" }}>
                        Max: {formatLargeNumber(maxSupply)} HASH
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="font-mono text-[9px] text-muted-foreground mt-3 leading-relaxed">
                Wachstumsrate: ~0.94%/Jahr (UN Schätzung). Der Pool skaliert automatisch mit der Weltbevölkerung — 
                jeder neue Mensch kann biologisch minen und erweitert den Pool.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

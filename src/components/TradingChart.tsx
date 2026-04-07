/**
 * TradingChart — Real E-ME reward curve with MA7/MA21 lines.
 * Data comes from the on-chain reward calculator.
 */
import { useState, useEffect } from "react";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, ComposedChart, Line, Area, Bar } from "recharts";
import { getPriceHistory } from "@/lib/wallet-actions";

interface Props {
  className?: string;
}

export default function TradingChart({ className }: Props) {
  const [data, setData] = useState<Array<{ time: string; price: number; reward: number; ma7: number; ma21: number }>>([]);
  const [range, setRange] = useState<7 | 14 | 30>(30);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"price" | "reward">("price");

  useEffect(() => {
    setLoading(true);
    getPriceHistory(range).then(d => {
      setData(d);
      setLoading(false);
    });
  }, [range]);

  const currentPrice = data.length > 0 ? data[data.length - 1].price : 0;
  const startPrice = data.length > 0 ? data[0].price : 0;
  const change = startPrice > 0 ? ((currentPrice - startPrice) / startPrice) * 100 : 0;
  const currentReward = data.length > 0 ? data[data.length - 1].reward : 0;

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            {view === "price" ? "E-ME PRICE (USD)" : "MINING REWARD CURVE"}
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display text-2xl font-extrabold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              {view === "price" ? `$${currentPrice.toFixed(6)}` : `${currentReward.toFixed(2)} E-ME`}
            </span>
            {view === "price" && (
              <span
                className="font-mono text-xs font-bold"
                style={{ color: change >= 0 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))" }}
              >
                {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-1 items-end">
          {/* View toggle */}
          <div className="flex gap-1">
            {(["price", "reward"] as const).map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="font-mono text-[9px] font-semibold px-2 py-0.5 rounded transition-all"
                style={{
                  background: view === v ? "hsl(var(--bloom-pink) / 0.15)" : "transparent",
                  color: view === v ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                }}
              >
                {v === "price" ? "PRICE" : "REWARD"}
              </button>
            ))}
          </div>
          {/* Range selector */}
          <div className="flex gap-1">
            {([7, 14, 30] as const).map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-lg transition-all"
                style={{
                  background: range === r ? "hsl(var(--bloom-cyan) / 0.15)" : "transparent",
                  color: range === r ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                  border: `1px solid ${range === r ? "hsl(var(--bloom-cyan) / 0.3)" : "transparent"}`,
                }}
              >
                {r}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="h-[200px] flex items-center justify-center">
          <span className="font-mono text-xs text-muted-foreground animate-pulse">Querying on-chain data…</span>
        </div>
      ) : (
        <div className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="priceGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(175, 80%, 45%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(175, 80%, 45%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="rewardGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(345, 80%, 55%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(345, 80%, 55%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="time"
                tick={{ fontSize: 9, fill: "hsl(225, 15%, 40%)", fontFamily: "JetBrains Mono" }}
                tickFormatter={(v: string) => v.slice(5)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                orientation="right"
                tick={{ fontSize: 9, fill: "hsl(225, 15%, 40%)", fontFamily: "JetBrains Mono" }}
                tickFormatter={(v: number) => view === "price" ? `$${v.toFixed(4)}` : v.toFixed(0)}
                axisLine={false}
                tickLine={false}
                width={60}
              />
              <Tooltip
                contentStyle={{
                  background: "hsl(225, 25%, 7%)",
                  border: "1px solid hsl(175, 80%, 45%, 0.2)",
                  borderRadius: 8,
                  fontFamily: "JetBrains Mono",
                  fontSize: 10,
                }}
                labelStyle={{ color: "hsl(210, 20%, 80%)" }}
                formatter={(value: number, name: string) => {
                  if (name === "price") return [`$${value.toFixed(8)}`, "Price"];
                  if (name === "reward") return [`${value.toFixed(2)} E-ME`, "Reward"];
                  if (name === "ma7") return [`$${value.toFixed(8)}`, "MA7"];
                  if (name === "ma21") return [`$${value.toFixed(8)}`, "MA21"];
                  return [value, name];
                }}
              />
              {view === "price" ? (
                <>
                  <Area type="monotone" dataKey="price" stroke="hsl(175, 80%, 45%)" strokeWidth={2} fill="url(#priceGradient)" />
                  <Line type="monotone" dataKey="ma7" stroke="hsl(345, 80%, 55%)" strokeWidth={1} dot={false} strokeDasharray="4 2" />
                  <Line type="monotone" dataKey="ma21" stroke="hsl(45, 90%, 55%)" strokeWidth={1} dot={false} strokeDasharray="2 2" />
                </>
              ) : (
                <Area type="monotone" dataKey="reward" stroke="hsl(345, 80%, 55%)" strokeWidth={2} fill="url(#rewardGradient)" />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Legend */}
      {view === "price" && (
        <div className="flex items-center justify-center gap-4 mt-2">
          {[
            { label: "Price", color: "hsl(175, 80%, 45%)" },
            { label: "MA7", color: "hsl(345, 80%, 55%)" },
            { label: "MA21", color: "hsl(45, 90%, 55%)" },
          ].map(l => (
            <div key={l.label} className="flex items-center gap-1.5">
              <div className="h-0.5 w-3 rounded" style={{ background: l.color }} />
              <span className="font-mono text-[9px]" style={{ color: l.color }}>{l.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="mt-2 text-center font-mono text-[8px] text-muted-foreground">
        Data from on-chain reward calculator · Contract {MINING_CONTRACT_ADDRESS.slice(0, 10)}…
      </div>
    </div>
  );
}

import { MINING_CONTRACT_ADDRESS } from "@/lib/mining-contract";

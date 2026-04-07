/**
 * TradingChart — Bonding curve price chart with MA7/MA21 lines and volume bars.
 */
import { useState, useEffect } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, Bar, ComposedChart, Line } from "recharts";
import { getPriceHistory } from "@/lib/wallet-actions";

interface Props {
  className?: string;
}

export default function TradingChart({ className }: Props) {
  const [data, setData] = useState<Array<{ time: string; price: number; volume: number; ma7: number; ma21: number }>>([]);
  const [range, setRange] = useState<7 | 14 | 30>(30);
  const [loading, setLoading] = useState(true);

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

  return (
    <div className={className}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            E-ME / USD — BONDING CURVE
          </div>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="font-display text-2xl font-extrabold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              ${currentPrice.toFixed(4)}
            </span>
            <span
              className="font-mono text-xs font-bold"
              style={{ color: change >= 0 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))" }}
            >
              {change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(2)}%
            </span>
          </div>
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

      {loading ? (
        <div className="h-[200px] flex items-center justify-center">
          <span className="font-mono text-xs text-muted-foreground animate-pulse">Loading chart…</span>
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
              </defs>
              <XAxis
                dataKey="time"
                tick={{ fontSize: 9, fill: "hsl(225, 15%, 40%)", fontFamily: "JetBrains Mono" }}
                tickFormatter={(v: string) => v.slice(5)}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="price"
                orientation="right"
                tick={{ fontSize: 9, fill: "hsl(225, 15%, 40%)", fontFamily: "JetBrains Mono" }}
                tickFormatter={(v: number) => `$${v.toFixed(3)}`}
                axisLine={false}
                tickLine={false}
                width={55}
              />
              <YAxis yAxisId="volume" orientation="left" hide />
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
                  if (name === "price") return [`$${value.toFixed(6)}`, "Price"];
                  if (name === "ma7") return [`$${value.toFixed(6)}`, "MA7"];
                  if (name === "ma21") return [`$${value.toFixed(6)}`, "MA21"];
                  if (name === "volume") return [value.toLocaleString(), "Vol"];
                  return [value, name];
                }}
              />
              <Bar yAxisId="volume" dataKey="volume" fill="hsl(175, 80%, 45%)" fillOpacity={0.08} />
              <Area
                yAxisId="price"
                type="monotone"
                dataKey="price"
                stroke="hsl(175, 80%, 45%)"
                strokeWidth={2}
                fill="url(#priceGradient)"
              />
              <Line
                yAxisId="price"
                type="monotone"
                dataKey="ma7"
                stroke="hsl(345, 80%, 55%)"
                strokeWidth={1}
                dot={false}
                strokeDasharray="4 2"
              />
              <Line
                yAxisId="price"
                type="monotone"
                dataKey="ma21"
                stroke="hsl(45, 90%, 55%)"
                strokeWidth={1}
                dot={false}
                strokeDasharray="2 2"
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Legend */}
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
    </div>
  );
}

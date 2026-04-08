/**
 * HASH Chain Explorer — Live block explorer showing all system wallet transactions on Base.
 */
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { SYSTEM_WALLET_ADDRESS } from "@/lib/blockchain";
import {
  getChain,
  getChainStats,
  type HashChainBlock,
  type HashChainTxType,
} from "@/lib/hash-chain";

const TYPE_COLORS: Record<HashChainTxType, string> = {
  genesis: "var(--bloom-gold)",
  mint: "var(--bloom-cyan)",
  transfer: "var(--bloom-pink)",
  anchor: "var(--bloom-cyan)",
  "device-link": "var(--bloom-gold)",
  post: "var(--bloom-pink)",
  "username-claim": "var(--bloom-gold)",
  "contract-call": "var(--bloom-cyan)",
  unknown: "var(--foreground)",
};

const TYPE_ICONS: Record<HashChainTxType, string> = {
  genesis: "🌅",
  mint: "⛏️",
  transfer: "💸",
  anchor: "⚓",
  "device-link": "🔗",
  post: "📝",
  "username-claim": "🏷️",
  "contract-call": "📜",
  unknown: "❓",
};

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
}

function shortenAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export default function HashChainExplorer() {
  const navigate = useNavigate();
  const [chain, setChain] = useState<HashChainBlock[]>([]);
  const [stats, setStats] = useState<Awaited<ReturnType<typeof getChainStats>> | null>(null);
  const [selectedBlock, setSelectedBlock] = useState<HashChainBlock | null>(null);
  const [filter, setFilter] = useState<HashChainTxType | "all">("all");
  const [isLive, setIsLive] = useState(true);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const [c, s] = await Promise.all([getChain(), getChainStats()]);
    setChain(c);
    setStats(s);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Live polling
  useEffect(() => {
    if (!isLive) return;
    const interval = setInterval(refresh, 15000); // 15s — Basescan rate limits
    return () => clearInterval(interval);
  }, [isLive, refresh]);

  const filtered = filter === "all" ? chain : chain.filter(b => b.type === filter);
  const reversed = [...filtered].reverse(); // newest first

  return (
    <div className="min-h-screen bg-background pb-16">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate("/")}
            className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Back
          </button>
          <div className="text-center">
            <div className="font-mono text-[8px] tracking-[5px] text-muted-foreground">OPENOS v0.1</div>
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-cyan))" }}>
              HASH Chain Explorer
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => setIsLive(!isLive)}
              className="font-mono text-[9px] font-bold px-2 py-1 rounded-lg border transition-all"
              style={{
                borderColor: isLive ? "hsl(var(--bloom-cyan) / 0.5)" : "hsl(var(--border))",
                background: isLive ? "hsl(var(--bloom-cyan) / 0.1)" : "transparent",
                color: isLive ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
              }}
            >
              {isLive ? "● LIVE" : "○ PAUSED"}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-4 space-y-4">
        {/* System Wallet Info */}
        <div className="rounded-xl border border-border p-3 flex items-center gap-3">
          <div className="text-2xl">🔑</div>
          <div>
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">SYSTEM WALLET</div>
            <a
              href={`https://basescan.org/address/${SYSTEM_WALLET_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[10px] hover:underline"
              style={{ color: "hsl(var(--bloom-cyan))" }}
            >
              {SYSTEM_WALLET_ADDRESS}
            </a>
          </div>
        </div>

        {/* Stats Overview */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <StatCard label="TRANSACTIONS" value={stats.totalBlocks.toString()} color="bloom-cyan" />
            <StatCard label="SOURCE" value="BASE CHAIN" color="bloom-cyan" />
            <StatCard label="LATEST TX" value={stats.headHash.slice(0, 12) + "…"} color="bloom-pink" mono />
            <StatCard label="FIRST TX" value={stats.genesisHash.slice(0, 12) + "…"} color="bloom-gold" mono />
          </div>
        )}

        {/* Chain Info Banner */}
        <div
          className="rounded-xl border p-3 flex items-center gap-3"
          style={{
            borderColor: "hsl(var(--bloom-cyan) / 0.3)",
            background: "hsl(var(--bloom-cyan) / 0.05)",
          }}
        >
          <div className="text-2xl">⛓️</div>
          <div>
            <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
              Live on-chain data — {chain.length} transactions from Base blockchain
            </div>
            <div className="font-mono text-[9px] text-muted-foreground">
              All transactions signed by the system wallet — fetched directly from Base Mainnet
            </div>
          </div>
        </div>

        {/* TX Type Distribution */}
        {stats && (
          <div className="rounded-xl border border-border p-4">
            <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-3">
              TRANSACTION TYPES
            </div>
            <div className="flex flex-wrap gap-2">
              <FilterPill
                label="ALL"
                count={chain.length}
                active={filter === "all"}
                color="var(--foreground)"
                onClick={() => setFilter("all")}
              />
              {Object.entries(stats.txTypes).map(([type, count]) => (
                <FilterPill
                  key={type}
                  label={`${TYPE_ICONS[type as HashChainTxType] || ""} ${type.toUpperCase()}`}
                  count={count}
                  active={filter === type}
                  color={TYPE_COLORS[type as HashChainTxType] || "var(--foreground)"}
                  onClick={() => setFilter(type as HashChainTxType)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Block List */}
        <div className="space-y-1">
          <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-2">
            TRANSACTIONS ({reversed.length})
          </div>

          {loading ? (
            <div className="rounded-xl border border-border p-8 text-center">
              <div className="text-3xl mb-2 animate-spin">⛓️</div>
              <div className="font-mono text-sm text-muted-foreground">Loading from Base blockchain…</div>
            </div>
          ) : reversed.length === 0 ? (
            <div className="rounded-xl border border-border p-8 text-center">
              <div className="text-3xl mb-2">⛓️</div>
              <div className="font-mono text-sm text-muted-foreground">No transactions yet</div>
            </div>
          ) : (
            reversed.map((block, i) => (
              <BlockRow
                key={`${block.txHash}-${block.index}`}
                block={block}
                isFirst={i === 0}
                isSelected={selectedBlock?.txHash === block.txHash}
                onClick={() => setSelectedBlock(selectedBlock?.txHash === block.txHash ? null : block)}
              />
            ))
          )}
        </div>

        {/* Selected Block Detail */}
        {selectedBlock && (
          <div
            className="rounded-2xl border p-5 space-y-3 sticky bottom-4"
            style={{
              borderColor: `hsl(${TYPE_COLORS[selectedBlock.type]} / 0.3)`,
              background: "hsl(var(--card))",
              boxShadow: "0 -8px 30px hsl(var(--background) / 0.8)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{
                color: `hsl(${TYPE_COLORS[selectedBlock.type]})`,
              }}>
                {TYPE_ICONS[selectedBlock.type]} TX #{selectedBlock.index} DETAILS
              </div>
              <button
                onClick={() => setSelectedBlock(null)}
                className="font-mono text-[9px] text-muted-foreground hover:text-foreground"
              >
                ✕ CLOSE
              </button>
            </div>

            <DetailRow label="TX Hash" value={selectedBlock.txHash} color="bloom-cyan" copyable link={`https://basescan.org/tx/${selectedBlock.txHash}`} />
            <DetailRow label="Type" value={`${TYPE_ICONS[selectedBlock.type]} ${selectedBlock.type.toUpperCase()}`} color="foreground" />
            <DetailRow label="Block" value={selectedBlock.blockNumber.toString()} color="bloom-gold" />
            <DetailRow label="Timestamp" value={new Date(selectedBlock.timestamp).toISOString()} color="foreground" />
            <DetailRow label="From" value={selectedBlock.from} color="bloom-cyan" copyable link={`https://basescan.org/address/${selectedBlock.from}`} />
            <DetailRow label="To" value={selectedBlock.to} color="bloom-pink" copyable link={selectedBlock.to.startsWith("0x") ? `https://basescan.org/address/${selectedBlock.to}` : undefined} />
            <DetailRow label="Gas Used" value={selectedBlock.gasUsed} color="foreground" />
            <DetailRow label="Status" value={selectedBlock.status === "success" ? "✅ Success" : "❌ Failed"} color={selectedBlock.status === "success" ? "bloom-cyan" : "destructive"} />
            <DetailRow label="Data" value={selectedBlock.data} color="foreground" />
          </div>
        )}
      </div>
      <AppFooter />
    </div>
  );
}

// ── Sub-components ──

function StatCard({ label, value, color, mono }: { label: string; value: string; color: string; mono?: boolean }) {
  return (
    <div className="rounded-xl border border-border p-3 text-center">
      <div className="font-mono text-[9px] tracking-wider text-muted-foreground mb-1">{label}</div>
      <div className={`font-mono text-sm font-bold ${mono ? "text-[10px]" : ""}`} style={{ color: `hsl(var(--${color}))` }}>
        {value}
      </div>
    </div>
  );
}

function FilterPill({ label, count, active, color, onClick }: {
  label: string; count: number; active: boolean; color: string; onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="font-mono text-[9px] font-bold px-3 py-1.5 rounded-lg border transition-all"
      style={{
        borderColor: active ? `hsl(${color} / 0.5)` : "hsl(var(--border))",
        background: active ? `hsl(${color} / 0.1)` : "transparent",
        color: active ? `hsl(${color})` : "hsl(var(--muted-foreground))",
      }}
    >
      {label} <span className="opacity-60">({count})</span>
    </button>
  );
}

function BlockRow({ block, isFirst, isSelected, onClick }: {
  block: HashChainBlock; isFirst: boolean; isSelected: boolean; onClick: () => void;
}) {
  const typeColor = TYPE_COLORS[block.type];
  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-lg border p-3 transition-all hover:bg-secondary/30"
      style={{
        borderColor: isSelected ? `hsl(${typeColor} / 0.5)` : "hsl(var(--border))",
        background: isSelected ? `hsl(${typeColor} / 0.05)` : "transparent",
      }}
    >
      <div className="flex items-center gap-3">
        <div className="flex flex-col items-center w-8 shrink-0">
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold border"
            style={{
              borderColor: `hsl(${typeColor} / 0.5)`,
              background: `hsl(${typeColor} / 0.1)`,
              color: `hsl(${typeColor})`,
            }}
          >
            {block.index}
          </div>
          {!isFirst && (
            <div className="w-px h-2 mt-0.5" style={{ background: `hsl(${typeColor} / 0.3)` }} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono text-[10px] font-bold" style={{ color: `hsl(${typeColor})` }}>
              {TYPE_ICONS[block.type]} {block.type.toUpperCase()}
            </span>
            <span className="font-mono text-[9px] text-muted-foreground">
              {timeAgo(block.timestamp)}
            </span>
            <span className={`font-mono text-[8px] px-1 py-0.5 rounded border ${block.status === "success" ? "" : "text-destructive"}`}
              style={{
                borderColor: block.status === "success" ? "hsl(var(--bloom-cyan) / 0.2)" : "hsl(var(--destructive) / 0.2)",
                color: block.status === "success" ? "hsl(var(--bloom-cyan) / 0.7)" : undefined,
              }}
            >
              {block.status === "success" ? "✓" : "✗"}
            </span>
            {isFirst && (
              <span className="font-mono text-[8px] px-1.5 py-0.5 rounded border animate-pulse"
                style={{
                  borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                  color: "hsl(var(--bloom-cyan))",
                  background: "hsl(var(--bloom-cyan) / 0.08)",
                }}
              >
                LATEST
              </span>
            )}
          </div>
          <div className="font-mono text-[9px] text-muted-foreground mt-0.5 truncate">
            {block.txHash.slice(0, 20)}… → {shortenAddr(block.to)}
          </div>
        </div>

        <a
          href={`https://basescan.org/tx/${block.txHash}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={e => e.stopPropagation()}
          className="shrink-0 font-mono text-[8px] px-2 py-1 rounded border transition-colors hover:text-foreground"
          style={{
            borderColor: "hsl(var(--bloom-gold) / 0.2)",
            color: "hsl(var(--bloom-gold) / 0.7)",
          }}
        >
          TX ↗
        </a>
      </div>
    </button>
  );
}

function DetailRow({ label, value, color, copyable, link }: {
  label: string; value: string; color: string; copyable?: boolean; link?: string;
}) {
  return (
    <div>
      <div className="font-mono text-[9px] text-muted-foreground mb-0.5">{label}</div>
      <div className="flex items-center gap-2">
        <div
          className="flex-1 font-mono text-[10px] break-all select-all rounded-lg px-3 py-1.5 border"
          style={{
            borderColor: `hsl(var(--${color}) / 0.15)`,
            background: `hsl(var(--${color}) / 0.04)`,
            color: `hsl(var(--${color}))`,
          }}
        >
          {value}
        </div>
        {copyable && (
          <button
            onClick={() => navigator.clipboard.writeText(value)}
            className="shrink-0 font-mono text-[8px] font-bold px-2 py-1.5 rounded-lg border transition-all active:scale-95"
            style={{
              borderColor: `hsl(var(--${color}) / 0.3)`,
              background: `hsl(var(--${color}) / 0.1)`,
              color: `hsl(var(--${color}))`,
            }}
          >
            COPY
          </button>
        )}
        {link && (
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-mono text-[8px] font-bold px-2 py-1.5 rounded-lg border transition-all"
            style={{
              borderColor: "hsl(var(--bloom-gold) / 0.3)",
              background: "hsl(var(--bloom-gold) / 0.1)",
              color: "hsl(var(--bloom-gold))",
            }}
          >
            VIEW ↗
          </a>
        )}
      </div>
    </div>
  );
}

function shortenAddr(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

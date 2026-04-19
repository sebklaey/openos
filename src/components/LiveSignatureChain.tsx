/**
 * LiveSignatureChain — Real-time animated display of the user's
 * actual EDNA signature chain as it's being produced.
 *
 * Game model: ONE chain-wide OSHASH stake unlocks recognition points
 * proportionally (1 OSHASH = 1 unlockable point). When flowers are
 * re-grown by movement, points are awarded against the stake budget.
 *
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { getSignLog, getCachedOshashBalance, type TrackName } from "@/lib/auto-sign";
import { tryAwardFlowerScore, wasRecognized, FLOWER_VAULT_ADDRESS } from "@/lib/flower-values";
import { transferOshash } from "@/lib/oshash-transfer";
import { loadChladniVault } from "@/lib/chladni-recognition";
import {
  getChainStake,
  getMaxPointsFromStake,
  getAwardedFromStake,
  getRemainingStakeBudget,
  addStakeDeposit,
} from "@/lib/chain-stake";
import { toast } from "sonner";

interface ChainEntry {
  track: TrackName;
  timestamp: number;
  sigHash: string;
  dataPreview: string;
}

const TRACK_COLORS: Record<string, string> = {
  edna: "hsl(var(--bloom-pink))",
  chladni: "hsl(var(--bloom-cyan))",
  temporal: "#a78bfa",
  epsychogram: "#f59e0b",
  waldo: "#10b981",
  "stress-test": "#ef4444",
  "community-guardian": "#06b6d4",
};

const TRACK_ICONS: Record<string, string> = {
  edna: "◈",
  chladni: "🌸",
  temporal: "⏱",
  epsychogram: "🧠",
  waldo: "👁",
  "stress-test": "⚡",
  "community-guardian": "🛡",
};

function timeAgo(ts: number): string {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 2) return "now";
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  return `${Math.floor(diff / 3600)}h`;
}

interface Props {
  maxVisible?: number;
  compact?: boolean;
  walletProvider?: any;
  walletAddress?: string | null;
}

export default function LiveSignatureChain({ maxVisible = 20, compact = false, walletProvider, walletAddress }: Props) {
  const [entries, setEntries] = useState<ChainEntry[]>([]);
  const [newIds, setNewIds] = useState<Set<string>>(new Set());
  const [oshash, setOshash] = useState(getCachedOshashBalance());
  const [stakeInput, setStakeInput] = useState("1");
  const [staking, setStaking] = useState(false);
  const [stakeVersion, setStakeVersion] = useState(0);
  const prevCountRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadEntries = useCallback(() => {
    const log = getSignLog();
    const latest = log.slice(-maxVisible).reverse();

    const fpMap: Record<string, number[]> = {};
    const vaultFps: number[][] = [];
    try {
      const vaults = loadChladniVault();
      for (const v of vaults) {
        for (const f of v.flowers) {
          if (Array.isArray(f.fingerprint) && f.fingerprint.length > 0) {
            vaultFps.push(f.fingerprint);
            if (f.signature) fpMap[f.signature] = f.fingerprint;
          }
        }
      }
    } catch {}

    // Recognition: stake-gated. Each chladni signature can claim 1 point
    // as long as the stake budget has remaining capacity.
    for (const e of latest) {
      if (e.track === "chladni") {
        const fp = fpMap[e.sigHash];
        const awarded = tryAwardFlowerScore(e.sigHash, fp, vaultFps);
        if (awarded) toast.success(`🌸 Flower recognized · +1 Flower Score`);
      }
    }

    if (log.length > prevCountRef.current && prevCountRef.current > 0) {
      const newEntries = log.slice(prevCountRef.current);
      const ids = new Set(newEntries.map(e => e.sigHash));
      setNewIds(ids);
      setTimeout(() => setNewIds(new Set()), 2000);
    }
    prevCountRef.current = log.length;
    setEntries(latest);
  }, [maxVisible]);

  useEffect(() => {
    loadEntries();
    const interval = setInterval(loadEntries, 1000);
    return () => clearInterval(interval);
  }, [loadEntries]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "openos-autosign-log") loadEntries();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [loadEntries]);

  useEffect(() => {
    const onBal = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.balance != null) setOshash(detail.balance);
    };
    window.addEventListener("oshash:balance", onBal);
    const poll = setInterval(() => setOshash(getCachedOshashBalance()), 3000);
    return () => { window.removeEventListener("oshash:balance", onBal); clearInterval(poll); };
  }, []);

  useEffect(() => {
    const onUpd = () => setStakeVersion(v => v + 1);
    window.addEventListener("chain-stake:updated", onUpd);
    window.addEventListener("flower-score:updated", onUpd);
    return () => {
      window.removeEventListener("chain-stake:updated", onUpd);
      window.removeEventListener("flower-score:updated", onUpd);
    };
  }, []);

  const handleStake = useCallback(async () => {
    const amount = parseFloat(stakeInput) || 0;
    if (!amount || amount <= 0) {
      toast.error("Enter a valid OSHASH amount");
      return;
    }
    if (!walletProvider) {
      toast.error("Connect your wallet first");
      return;
    }
    setStaking(true);
    try {
      const { txHash, from } = await transferOshash(FLOWER_VAULT_ADDRESS, amount, walletProvider);
      addStakeDeposit({
        amount,
        txHash,
        timestamp: Date.now(),
        fromAddress: from || walletAddress || "",
      });
      toast.success(`Staked ${amount} OSHASH · +${Math.floor(amount)} unlockable points`);
      setStakeInput("1");
    } catch (err: any) {
      toast.error(err?.shortMessage || err?.message || "Stake failed");
    } finally {
      setStaking(false);
    }
  }, [stakeInput, walletProvider, walletAddress]);

  if (entries.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground text-sm">
        <div className="animate-pulse">⏳ Warte auf Signaturen…</div>
        <p className="text-xs mt-1">Interagiere mit der App um deine Chain zu starten</p>
      </div>
    );
  }

  const totalSigs = prevCountRef.current;
  const stake = getChainStake();
  const maxPts = getMaxPointsFromStake();
  const awarded = getAwardedFromStake();
  const remaining = getRemainingStakeBudget();
  const pct = maxPts > 0 ? Math.min(100, (awarded / maxPts) * 100) : 0;

  return (
    <div className="space-y-2">
      {/* Header stats */}
      <div className="flex items-center justify-between px-1 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
          <span className="text-xs font-medium text-foreground">Live Signature Chain</span>
        </div>
        <span className="text-xs font-mono text-muted-foreground">{totalSigs} sigs</span>
      </div>

      {/* Chain Stake control */}
      <div
        className="rounded-xl border border-border/40 p-3 space-y-2"
        style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.06), hsl(var(--bloom-cyan) / 0.06))" }}
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex flex-col">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">CHAIN Value</span>
            <span className="text-sm font-mono font-bold text-foreground">
              ◈ {stake.toLocaleString(undefined, { maximumFractionDigits: 4 })} OSHASH
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">POINTS UNLOCKED</span>
            <span className="text-sm font-mono font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
              {awarded} / {maxPts}
              <span className="ml-1 text-[10px] text-muted-foreground">({remaining} left)</span>
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 rounded-full overflow-hidden bg-border/40">
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
            }}
          />
        </div>

        {/* Add to stake */}
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            min="1"
            step="any"
            placeholder="1"
            value={stakeInput}
            onChange={(e) => setStakeInput(e.target.value)}
            disabled={staking}
            className="h-7 flex-1 px-2 text-xs font-mono rounded border border-border/40 bg-background/60 focus:outline-none focus:border-border"
          />
          <span className="text-[10px] text-muted-foreground">OSHASH</span>
          <button
            type="button"
            onClick={handleStake}
            disabled={staking || !walletProvider}
            className="h-7 px-3 text-[11px] font-semibold rounded text-white disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}
            title="Stake OSHASH on your whole chain — proportionally earns points as flowers are recognized"
          >
            {staking ? "Staking…" : stake > 0 ? "+ Increase Stake" : "◈ Stake on Chain"}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground leading-snug">
          One stake covers your whole chain. Each 1 OSHASH staked unlocks 1 point that gets awarded as your flowers re-grow through movement.
        </p>
      </div>

      {/* Chain visualization */}
      <div
        ref={containerRef}
        className={`relative overflow-hidden rounded-xl border border-border/40 bg-card/50 ${compact ? "max-h-[200px]" : "max-h-[400px]"} overflow-y-auto`}
        style={{ scrollbarWidth: "thin" }}
      >
        <div className="absolute left-5 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-border/60 to-transparent" />

        <div className="py-2 space-y-0">
          {entries.map((entry, i) => {
            const isNew = newIds.has(entry.sigHash);
            const color = TRACK_COLORS[entry.track] || "#888";
            const icon = TRACK_ICONS[entry.track] || "•";

            return (
              <div
                key={entry.sigHash + entry.timestamp}
                className={`relative flex items-start gap-3 px-3 py-1.5 transition-all duration-500 ${isNew ? "animate-fade-in" : ""}`}
                style={isNew ? { background: `linear-gradient(90deg, ${color}10 0%, transparent 60%)` } : undefined}
              >
                <div className="relative z-10 mt-1 flex-shrink-0">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center text-[8px] ${isNew ? "scale-125" : ""}`}
                    style={{
                      borderColor: color,
                      background: isNew ? color : "transparent",
                      transition: "all 0.3s ease",
                      boxShadow: isNew ? `0 0 8px ${color}60` : "none",
                    }}
                  >
                    {i === 0 && <span className="text-[6px]">{icon}</span>}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color }}>
                      {entry.track}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{timeAgo(entry.timestamp)}</span>
                    {entry.track === "chladni" && wasRecognized(entry.sigHash) && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: "hsl(var(--bloom-cyan) / 0.15)", color: "hsl(var(--bloom-cyan))" }}
                      >
                        ✓ +1 pt
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-foreground/80 truncate">{entry.sigHash}</div>
                  {!compact && (
                    <div className="text-[9px] text-muted-foreground/60 truncate mt-0.5">
                      {entry.dataPreview.slice(0, 60)}…
                    </div>
                  )}
                </div>

                {i < entries.length - 1 && (
                  <div className="absolute left-[19px] top-7 w-px h-full" style={{ background: `${color}30` }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {!compact && (
        <div className="flex flex-wrap gap-1.5 px-1">
          {Object.entries(TRACK_COLORS).map(([track, color]) => {
            const count = entries.filter(e => e.track === track).length;
            if (count === 0) return null;
            return (
              <div
                key={track}
                className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-medium"
                style={{ background: `${color}15`, color }}
              >
                {TRACK_ICONS[track]} {track} ({count})
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

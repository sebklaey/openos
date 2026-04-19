/**
 * LiveSignatureChain — Real-time animated display of the user's
 * actual EDNA signature chain as it's being produced.
 * 
 * Reads from the auto-sign log (localStorage) and listens for
 * new signatures via console intercept + polling.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { getSignLog, getCachedOshashBalance, type TrackName } from "@/lib/auto-sign";
import { getFlowerValue, recordFlowerValue, FLOWER_VAULT_ADDRESS, tryAwardFlowerScore, wasRecognized } from "@/lib/flower-values";
import { transferOshash } from "@/lib/oshash-transfer";
import { loadChladniVault } from "@/lib/chladni-recognition";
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
  const [valueInputs, setValueInputs] = useState<Record<string, string>>({});
  const [sendingFor, setSendingFor] = useState<string | null>(null);
  const [valuesVersion, setValuesVersion] = useState(0);
  const prevCountRef = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadEntries = useCallback(() => {
    const log = getSignLog();
    const latest = log.slice(-maxVisible).reverse();

    // Build sigHash → fingerprint map AND vault fingerprint list
    // for both direct lookup and fuzzy match against the user's Chladni chain.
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

    // Recognition: award Flower Score if chladni sig matches the user's
    // Chladni vault (touchscreen-produced) OR a previously valued flower.
    for (const e of latest) {
      if (e.track === "chladni") {
        const fp = fpMap[e.sigHash];
        const awarded = tryAwardFlowerScore(e.sigHash, fp, vaultFps);
        if (awarded) {
          toast.success(`🌸 Flower recognized · +1 Flower Score`);
        }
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
    const onUpd = () => setValuesVersion(v => v + 1);
    window.addEventListener("flower-values:updated", onUpd);
    return () => window.removeEventListener("flower-values:updated", onUpd);
  }, []);

  const handleGiveValue = useCallback(async (sigHash: string) => {
    const raw = (valueInputs[sigHash] ?? "1").trim();
    const amount = parseFloat(raw) || 1;
    if (!amount || amount <= 0) {
      toast.error("Enter a valid OSHASH amount");
      return;
    }
    if (!walletProvider) {
      toast.error("Connect your Farcaster wallet first");
      return;
    }
    setSendingFor(sigHash);
    try {
      const { txHash, from } = await transferOshash(FLOWER_VAULT_ADDRESS, amount, walletProvider);
      let fingerprint: number[] | undefined;
      try {
        const vaults = loadChladniVault();
        for (const v of vaults) {
          const f = v.flowers.find(fl => fl.signature === sigHash);
          if (f) { fingerprint = f.fingerprint; break; }
        }
      } catch {}
      recordFlowerValue({
        sigHash,
        amount,
        txHash,
        timestamp: Date.now(),
        fromAddress: from || walletAddress || "",
        fingerprint,
      });
      toast.success(`Sent ${amount} OSHASH to flower • tx ${txHash.slice(0, 10)}…`);
      setValueInputs(prev => ({ ...prev, [sigHash]: "" }));
    } catch (err: any) {
      toast.error(err?.shortMessage || err?.message || "Transfer failed");
    } finally {
      setSendingFor(null);
    }
  }, [valueInputs, walletProvider, walletAddress]);

  const [bulkRunning, setBulkRunning] = useState(false);
  const handleBulkGiveValue = useCallback(async () => {
    if (!walletProvider) {
      toast.error("Connect your Farcaster wallet first");
      return;
    }
    const targets = entries.filter(e => e.track === "chladni" && getFlowerValue(e.sigHash) <= 0);
    if (targets.length === 0) {
      toast.info("All visible flowers already have value");
      return;
    }
    setBulkRunning(true);
    let ok = 0, fail = 0;
    const vaults = (() => { try { return loadChladniVault(); } catch { return []; } })();
    for (const e of targets) {
      setSendingFor(e.sigHash);
      try {
        const { txHash, from } = await transferOshash(FLOWER_VAULT_ADDRESS, 1, walletProvider);
        let fingerprint: number[] | undefined;
        for (const v of vaults) {
          const f = v.flowers.find(fl => fl.signature === e.sigHash);
          if (f) { fingerprint = f.fingerprint; break; }
        }
        recordFlowerValue({
          sigHash: e.sigHash,
          amount: 1,
          txHash,
          timestamp: Date.now(),
          fromAddress: from || walletAddress || "",
          fingerprint,
        });
        ok++;
      } catch (err: any) {
        fail++;
        const msg = (err?.message || "").toLowerCase();
        if (msg.includes("reject") || msg.includes("denied") || msg.includes("cancel")) {
          toast.error("Bulk cancelled");
          break;
        }
      }
    }
    setSendingFor(null);
    setBulkRunning(false);
    toast.success(`Bulk done · ${ok} sent${fail ? ` · ${fail} failed` : ""}`);
  }, [entries, walletProvider, walletAddress]);

  if (entries.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground text-sm">
        <div className="animate-pulse">⏳ Warte auf Signaturen…</div>
        <p className="text-xs mt-1">Interagiere mit der App um deine Chain zu starten</p>
      </div>
    );
  }

  const totalSigs = prevCountRef.current;

  return (
    <div className="space-y-2">
      {/* Header stats */}
      <div className="flex items-center justify-between px-1 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: "hsl(var(--bloom-cyan))" }} />
          <span className="text-xs font-medium text-foreground">Live Signature Chain</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-muted-foreground">{totalSigs} sigs</span>
          <button
            type="button"
            onClick={handleBulkGiveValue}
            disabled={bulkRunning || !walletProvider}
            className="h-6 px-2 text-[10px] font-semibold rounded text-white disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}
            title="Send 1 OSHASH to every visible chladni flower without value"
          >
            {bulkRunning ? "Bulk sending…" : "◈ Bulk Give Value (1 OSHASH each)"}
          </button>
        </div>
      </div>

      {/* Chain visualization */}
      <div 
        ref={containerRef}
        className={`relative overflow-hidden rounded-xl border border-border/40 bg-card/50 ${compact ? "max-h-[200px]" : "max-h-[400px]"} overflow-y-auto`}
        style={{ scrollbarWidth: "thin" }}
      >
        {/* Chain line */}
        <div className="absolute left-5 top-0 bottom-0 w-px bg-gradient-to-b from-transparent via-border/60 to-transparent" />

        <div className="py-2 space-y-0">
          {entries.map((entry, i) => {
            const isNew = newIds.has(entry.sigHash);
            const color = TRACK_COLORS[entry.track] || "#888";
            const icon = TRACK_ICONS[entry.track] || "•";

            return (
              <div
                key={entry.sigHash + entry.timestamp}
                className={`relative flex items-start gap-3 px-3 py-1.5 transition-all duration-500 ${
                  isNew ? "animate-fade-in" : ""
                }`}
                style={isNew ? { 
                  background: `linear-gradient(90deg, ${color}10 0%, transparent 60%)`,
                } : undefined}
              >
                {/* Node dot */}
                <div className="relative z-10 mt-1 flex-shrink-0">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center text-[8px] ${
                      isNew ? "scale-125" : ""
                    }`}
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

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span 
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color }}
                    >
                      {entry.track}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{timeAgo(entry.timestamp)}</span>
                    {entry.track === "chladni" && getFlowerValue(entry.sigHash) > 0 && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: "hsl(var(--bloom-pink) / 0.15)", color: "hsl(var(--bloom-pink))" }}
                      >
                        ◈ {getFlowerValue(entry.sigHash).toLocaleString(undefined, { maximumFractionDigits: 4 })} OSHASH
                      </span>
                    )}
                    {entry.track === "chladni" && wasRecognized(entry.sigHash) && (
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                        style={{ background: "hsl(var(--bloom-cyan) / 0.15)", color: "hsl(var(--bloom-cyan))" }}
                      >
                        ✓ Recognized
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-foreground/80 truncate">
                    {entry.sigHash}
                  </div>
                  {!compact && (
                    <div className="text-[9px] text-muted-foreground/60 truncate mt-0.5">
                      {entry.dataPreview.slice(0, 60)}…
                    </div>
                  )}

                  {/* Give Value control — chladni only */}
                  {entry.track === "chladni" && (
                    <div className="flex items-center gap-1 mt-1.5">
                      <input
                        type="number"
                        min="0.0001"
                        step="any"
                        placeholder="1"
                        value={valueInputs[entry.sigHash] ?? ""}
                        onChange={(e) => setValueInputs(prev => ({ ...prev, [entry.sigHash]: e.target.value }))}
                        disabled={sendingFor === entry.sigHash}
                        className="h-6 w-16 px-1.5 text-[10px] font-mono rounded border border-border/40 bg-background/60 focus:outline-none focus:border-border"
                      />
                      <span className="text-[9px] text-muted-foreground">OSHASH</span>
                      <button
                        type="button"
                        onClick={() => handleGiveValue(entry.sigHash)}
                        disabled={sendingFor === entry.sigHash || !walletProvider}
                        className="h-6 px-2 text-[10px] font-semibold rounded text-white disabled:opacity-50 disabled:cursor-not-allowed"
                        style={{ background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))" }}
                      >
                        {sendingFor === entry.sigHash ? "Sending…" : "Give Value"}
                      </button>
                    </div>
                  )}
                </div>

                {/* Chain link indicator */}
                {i < entries.length - 1 && (
                  <div className="absolute left-[19px] top-7 w-px h-full" style={{ background: `${color}30` }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Track breakdown */}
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

/**
 * SessionMining — Live session mining + on-chain HASH balance display.
 * Tokens accumulate through interaction, then crystallize on-chain via Web4SovereignOS.
 */

import { MINING_CONTRACT_ADDRESS, getSystemWalletAddress } from "@/lib/mining-contract";

interface Props {
  tokens: number;
  isInteracting: boolean;
  sessionActive: boolean;
  interactionScore: number;
  onChainBalance: string;
  satoshiMonth: string;
  userWalletAddress: string;
  isCrystallizing: boolean;
  lastCrystallizeTx: string | null;
  onCrystallize: () => void;
  error?: string | null;
}

export default function SessionMining({
  tokens, isInteracting, sessionActive, interactionScore,
  onChainBalance, satoshiMonth, userWalletAddress,
  isCrystallizing, lastCrystallizeTx, onCrystallize, error,
}: Props) {
  if (!sessionActive) return null;

  const canCrystallize = tokens >= 0.01 && interactionScore >= 80 && !isCrystallizing;
  const balanceNum = parseFloat(onChainBalance) || 0;

  return (
    <div className="space-y-3">
      {/* On-chain HASH balance */}
      <div
        className="rounded-xl border p-4"
        style={{
          borderColor: "hsl(var(--bloom-cyan) / 0.2)",
          background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), hsl(var(--bloom-pink) / 0.03))",
        }}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
            WALLET BALANCE
          </span>
          {satoshiMonth && (
            <span className="font-mono text-[9px] tracking-wider px-2 py-0.5 rounded-full border"
              style={{
                borderColor: "hsl(var(--bloom-pink) / 0.2)",
                background: "hsl(var(--bloom-pink) / 0.08)",
                color: "hsl(var(--bloom-pink))",
              }}
            >
              ☽ {satoshiMonth}
            </span>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <span className="font-display text-3xl font-extrabold" style={{ color: "hsl(var(--bloom-cyan))" }}>
            {balanceNum.toFixed(4)}
          </span>
          <span className="font-mono text-xs font-semibold" style={{ color: "hsl(var(--bloom-pink))" }}>HASH</span>
        </div>

        <div className="font-mono text-[9px] text-muted-foreground mt-1.5 space-y-0.5">
          <div className="flex justify-between">
            <span>WALLET</span>
            <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
              {userWalletAddress ? `${userWalletAddress.slice(0, 8)}…${userWalletAddress.slice(-6)}` : "—"}
            </span>
          </div>
          <div className="flex justify-between">
            <span>CONTRACT</span>
            <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>
              {MINING_CONTRACT_ADDRESS.slice(0, 8)}…{MINING_CONTRACT_ADDRESS.slice(-6)}
            </span>
          </div>
        </div>
      </div>

      {/* Session mining (pending) */}
      <div
        className="rounded-xl border p-4"
        style={{
          borderColor: isInteracting ? "hsl(var(--bloom-cyan) / 0.3)" : "hsl(var(--border))",
          background: isInteracting
            ? "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), transparent)"
            : "hsl(var(--card))",
          transition: "all 0.5s",
        }}
      >
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div
              className="h-2 w-2 rounded-full"
              style={{
                backgroundColor: isInteracting ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                boxShadow: isInteracting ? "0 0 8px hsl(var(--bloom-cyan))" : "none",
                animation: isInteracting ? "pulse 1s ease infinite" : "none",
              }}
            />
            <span className="font-mono text-[10px] tracking-[3px] uppercase"
              style={{ color: isInteracting ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))" }}
            >
              {isInteracting ? "MINING ACTIVE" : "MINING PAUSED"}
            </span>
          </div>
          <span className="font-mono text-[9px] tracking-wider text-muted-foreground">
            SESSION
          </span>
        </div>

        <div className="flex items-baseline gap-2 mb-1">
          <span className="font-mono text-2xl font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
            {tokens.toFixed(4)}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">PENDING E-ME</span>
        </div>

        {/* Interaction score bar */}
        <div className="mt-2 mb-2">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-[9px] text-muted-foreground">INTERACTION SCORE</span>
            <span className="font-mono text-[10px] font-bold" style={{
              color: interactionScore >= 80 ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
            }}>
              {interactionScore}/100
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "hsl(var(--muted))" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${interactionScore}%`,
                background: interactionScore >= 80
                  ? "linear-gradient(90deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-pink)))"
                  : "hsl(var(--bloom-pink) / 0.5)",
              }}
            />
          </div>
        </div>

        {/* Crystallize button */}
        <button
          onClick={onCrystallize}
          disabled={!canCrystallize}
          className="w-full mt-2 font-mono text-xs font-bold tracking-wider py-2.5 rounded-lg transition-all"
          style={{
            background: canCrystallize
              ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))"
              : "hsl(var(--muted))",
            color: canCrystallize ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
            cursor: canCrystallize ? "pointer" : "default",
            opacity: canCrystallize ? 1 : 0.5,
          }}
        >
          {isCrystallizing ? "⟳ CRYSTALLIZING ON-CHAIN…" :
           interactionScore < 80 ? `SCORE ${interactionScore}/80 — KEEP INTERACTING` :
           tokens < 0.01 ? "ACCUMULATE MORE E-ME" :
           "✦ CRYSTALLIZE TO HASH ON-CHAIN"}
        </button>

        {error === "SYSTEM_WALLET_NEEDS_GAS" && (
          <div className="mt-3 p-3 rounded-lg border" style={{
            background: "hsl(45, 90%, 55% / 0.08)",
            borderColor: "hsl(45, 90%, 55% / 0.25)",
          }}>
            <p className="font-mono text-[10px] font-bold tracking-wider mb-1" style={{ color: "hsl(45, 90%, 55%)" }}>
              ⛽ SYSTEM WALLET NEEDS GAS
            </p>
            <p className="font-mono text-[10px] text-muted-foreground mb-2 leading-relaxed">
              Please send <span className="font-bold text-foreground">$0.20 in Base ETH</span> to:
            </p>
            <div
              className="font-mono text-[9px] p-2 rounded cursor-pointer select-all break-all"
              style={{ background: "hsl(var(--muted))", color: "hsl(var(--foreground))" }}
              onClick={() => navigator.clipboard.writeText(getSystemWalletAddress())}
              title="Click to copy"
            >
              {getSystemWalletAddress()}
            </div>
            <button
              onClick={onCrystallize}
              className="w-full mt-2 font-mono text-[10px] font-bold tracking-wider py-2 rounded-lg transition-all"
              style={{
                background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                color: "hsl(var(--bloom-dark))",
              }}
            >
              ↻ RETRY CRYSTALLIZATION
            </button>
          </div>
        )}

        {lastCrystallizeTx && (
          <div className="mt-2 text-center">
            <a
              href={`https://basescan.org/tx/${lastCrystallizeTx}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors"
            >
              Last TX: {lastCrystallizeTx.slice(0, 16)}… ↗
            </a>
          </div>
        )}

        <p className="font-mono text-[9px] text-muted-foreground mt-2 leading-relaxed">
          Mine E-ME through interaction. Crystallize to HASH on-chain (score ≥ 80).
          {!isInteracting && " Move, scroll, or type to resume mining."}
        </p>
      </div>
    </div>
  );
}

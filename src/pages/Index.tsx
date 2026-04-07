import { useState, useEffect } from "react";
import { useWeb4 } from "@/hooks/useWeb4";
import HeartBloom from "@/components/HeartBloom";
import { formatTokens, MONTH_THEMES } from "@/lib/web4-contract";

export default function Index() {
  const w = useWeb4();
  const [tab, setTab] = useState<"mine" | "trade">("mine");
  const [tradeAmount, setTradeAmount] = useState("1");
  const [cooldownLeft, setCooldownLeft] = useState(0);

  // Cooldown timer
  useEffect(() => {
    const iv = setInterval(() => {
      const left = Math.max(0, w.cooldownEnd - Date.now());
      setCooldownLeft(left);
    }, 1000);
    return () => clearInterval(iv);
  }, [w.cooldownEnd]);

  const cooldownMin = Math.floor(cooldownLeft / 60000);
  const cooldownSec = Math.floor((cooldownLeft % 60000) / 1000);
  const balance = w.identityData?.balance || "0";
  const monthColor = w.monthTheme.color;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div>
            <div className="font-mono text-[7px] tracking-[5px] text-muted-foreground">WEB4</div>
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: monthColor }}>
              OpenOS
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="font-mono text-[9px] text-muted-foreground tracking-wider">
                {w.satoshiMonth.name.toUpperCase()} MONTH
              </div>
              <div className="font-mono text-[10px] font-bold" style={{ color: monthColor }}>
                {w.displayId}
              </div>
            </div>
            <div className="h-2.5 w-2.5 rounded-full" style={{
              backgroundColor: w.miningActive && w.isInteracting ? monthColor : "hsl(var(--muted-foreground))",
              boxShadow: w.miningActive && w.isInteracting ? `0 0 8px ${monthColor}` : "none",
              transition: "all 0.5s",
            }} />
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-lg flex">
          {(["mine", "trade"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-xs font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? monthColor : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? monthColor : "transparent",
              }}
            >
              {t === "mine" ? "⛏ Mine" : "⚡ Trade"}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-lg w-full flex-1 px-4 py-4 pb-24">

        {/* ─── MINE TAB ─── */}
        {tab === "mine" && (
          <div className="flex flex-col items-center">

            {/* Human Proof Screen */}
            {!w.humanVerified && (
              <div className="flex flex-col items-center w-full">
                <p className="font-mono text-xs text-muted-foreground mb-4 text-center tracking-wider">
                  TAP THE BLOOM TO PROVE HUMANITY
                </p>

                {/* Bloom */}
                <div
                  className="relative cursor-pointer select-none"
                  onPointerDown={w.startHumanProof}
                  onPointerUp={w.cancelHumanProof}
                  onPointerLeave={w.cancelHumanProof}
                >
                  <HeartBloom
                    isRecognized={false}
                    isInteracting={w.proofProgress > 0}
                    identityHash={w.userAddress}
                    size={280}
                  />

                  {/* Progress ring */}
                  {w.proofProgress > 0 && (
                    <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 280 280">
                      <circle cx="140" cy="140" r="130" fill="none" stroke="hsl(var(--bloom-pink) / 0.15)" strokeWidth="3" />
                      <circle cx="140" cy="140" r="130" fill="none" stroke={monthColor} strokeWidth="3"
                        strokeDasharray={`${2 * Math.PI * 130}`}
                        strokeDashoffset={`${2 * Math.PI * 130 * (1 - w.proofProgress / 100)}`}
                        strokeLinecap="round" transform="rotate(-90 140 140)"
                        style={{ transition: "stroke-dashoffset 0.1s linear" }}
                      />
                    </svg>
                  )}

                  {/* Center text */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                      <div className="font-display text-lg font-bold" style={{ color: monthColor, textShadow: `0 0 30px ${monthColor}40` }}>
                        {w.proofProgress > 0 ? `${Math.round(w.proofProgress)}%` : "HOLD"}
                      </div>
                      <div className="font-mono text-[8px] tracking-[3px] text-muted-foreground mt-1">
                        {w.proofProgress > 0 ? "SCANNING..." : "3 SECONDS"}
                      </div>
                    </div>
                  </div>
                </div>

                {w.error && (
                  <p className="font-mono text-[10px] text-destructive mt-3 text-center">{w.error}</p>
                )}

                <p className="font-mono text-[9px] text-muted-foreground mt-4 text-center leading-relaxed max-w-xs">
                  Hold the bloom for 3 seconds. Your device's biological noise and interaction patterns
                  are analyzed to verify you're human. No data leaves your device.
                </p>
              </div>
            )}

            {/* Mining Active Screen */}
            {w.humanVerified && (
              <>
                {/* Live Balances */}
                <div className="w-full rounded-2xl border p-4 mb-4" style={{
                  borderColor: `${monthColor}30`,
                  background: `linear-gradient(135deg, ${monthColor}08, transparent)`,
                }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="font-mono text-[9px] tracking-[3px] text-muted-foreground">SEBKLAEY HASH</span>
                    <span className="font-mono text-[9px] tracking-wider" style={{ color: monthColor }}>
                      {w.satoshiMonth.name.toUpperCase()}
                    </span>
                  </div>

                  <div className="font-display text-3xl font-bold mb-1" style={{ color: monthColor }}>
                    {formatTokens(balance)}
                  </div>
                  <div className="font-mono text-[10px] text-muted-foreground">
                    HASH · ${(parseFloat(balance) * parseFloat(w.currentPrice)).toFixed(6)} ETH
                  </div>

                  {/* Sub-balances */}
                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3" style={{ borderTop: `1px solid ${monthColor}15` }}>
                    <div>
                      <div className="font-mono text-[8px] tracking-wider text-muted-foreground">SESSION</div>
                      <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                        {w.sessionTokens.toFixed(4)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[8px] tracking-wider text-muted-foreground">PRICE</div>
                      <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-pink))" }}>
                        {formatTokens(w.currentPrice, 6)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[8px] tracking-wider text-muted-foreground">SCORE</div>
                      <div className="font-mono text-sm font-bold" style={{
                        color: w.interactionScore >= 80 ? "hsl(var(--bloom-cyan))" : "hsl(var(--destructive))",
                      }}>
                        {w.interactionScore}/100
                      </div>
                    </div>
                  </div>
                </div>

                {/* Heart Bloom + Mining Status */}
                <div className="relative mb-4">
                  <HeartBloom
                    isRecognized={true}
                    isInteracting={w.isInteracting}
                    identityHash={w.userAddress}
                    size={200}
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                      {w.miningActive && w.isInteracting ? (
                        <>
                          <div className="font-display text-xs font-bold" style={{ color: monthColor }}>MINING</div>
                          <div className="font-mono text-[8px] text-muted-foreground">ACTIVE</div>
                        </>
                      ) : cooldownLeft > 0 ? (
                        <>
                          <div className="font-display text-xs font-bold text-muted-foreground">RECHARGING</div>
                          <div className="font-mono text-[10px]" style={{ color: monthColor }}>
                            {cooldownMin}:{cooldownSec.toString().padStart(2, "0")}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-display text-xs font-bold text-muted-foreground">IDLE</div>
                          <div className="font-mono text-[8px] text-muted-foreground">INTERACT TO MINE</div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mining indicator */}
                <div className="w-full rounded-xl border p-3 mb-3" style={{
                  borderColor: w.miningActive && w.isInteracting ? `${monthColor}30` : "hsl(var(--border))",
                  transition: "all 0.5s",
                }}>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="h-2 w-2 rounded-full" style={{
                      backgroundColor: w.miningActive && w.isInteracting ? monthColor : "hsl(var(--muted-foreground))",
                      boxShadow: w.miningActive && w.isInteracting ? `0 0 8px ${monthColor}` : "none",
                      animation: w.miningActive && w.isInteracting ? "pulse 1s ease infinite" : "none",
                    }} />
                    <span className="font-mono text-[10px] tracking-[3px]" style={{
                      color: w.miningActive && w.isInteracting ? monthColor : "hsl(var(--muted-foreground))",
                    }}>
                      {w.miningActive && w.isInteracting ? "HASHING ACTIVE" : w.isInteracting ? "WARMING UP" : "MINING PAUSED"}
                    </span>
                  </div>
                  <p className="font-mono text-[9px] text-muted-foreground leading-relaxed">
                    {w.miningActive && w.isInteracting
                      ? "Interaction verified. HASH tokens accumulating every 3 seconds."
                      : "Move, scroll, or type to resume mining. Idle >10s pauses hashing."}
                  </p>
                </div>

                {/* Last mint */}
                {w.lastMintTx && (
                  <div className="w-full rounded-xl border border-border p-3 mb-3">
                    <div className="font-mono text-[9px] tracking-wider text-muted-foreground mb-1">LAST MINT</div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-sm font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                        +{formatTokens(w.lastMintReward || "0")} HASH
                      </span>
                      <a href={`https://basescan.org/tx/${w.lastMintTx}`} target="_blank" rel="noopener noreferrer"
                        className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors">
                        {w.lastMintTx.slice(0, 12)}… ↗
                      </a>
                    </div>
                  </div>
                )}

                {/* Identity info */}
                <div className="w-full rounded-xl border border-border p-3">
                  <div className="font-mono text-[9px] tracking-[3px] text-muted-foreground mb-2">IDENTITY</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">Address</span>
                      <span className="font-mono text-[10px]">{w.userAddress.slice(0, 8)}…{w.userAddress.slice(-6)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">Status</span>
                      <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                        {w.identityData?.exists ? "ANCHORED" : "LOCAL"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">Network</span>
                      <span className="font-mono text-[10px]">Base Mainnet</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-mono text-[10px] text-muted-foreground">Contract</span>
                      <a href="https://basescan.org/address/0x71C41756bAAc794529E3f2590C5E15D7D7E2AEeE"
                        target="_blank" rel="noopener noreferrer"
                        className="font-mono text-[10px] text-muted-foreground hover:text-foreground">
                        0x71C4…AEeE ↗
                      </a>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ─── TRADE TAB ─── */}
        {tab === "trade" && (
          <div className="flex flex-col items-center">
            <div className="w-full rounded-2xl border p-5 mb-4" style={{
              borderColor: `${monthColor}20`,
              background: `linear-gradient(135deg, ${monthColor}06, transparent)`,
            }}>
              <div className="text-center mb-4">
                <div className="font-mono text-[9px] tracking-[3px] text-muted-foreground mb-1">BONDING CURVE</div>
                <div className="font-display text-2xl font-bold" style={{ color: monthColor }}>
                  {formatTokens(w.currentPrice, 8)} ETH
                </div>
                <div className="font-mono text-[10px] text-muted-foreground mt-1">
                  per HASH · Supply: {formatTokens(w.totalSupply, 2)}
                </div>
              </div>

              {/* Trade Input */}
              <div className="space-y-3">
                <div>
                  <label className="font-mono text-[9px] tracking-wider text-muted-foreground">AMOUNT (HASH)</label>
                  <input
                    type="number"
                    value={tradeAmount}
                    onChange={e => setTradeAmount(e.target.value)}
                    className="w-full mt-1 bg-background border border-border rounded-lg px-3 py-2 font-mono text-sm focus:outline-none focus:ring-1"
                    style={{ focusRingColor: monthColor } as any}
                    placeholder="1.0"
                    min="0"
                    step="0.1"
                  />
                </div>

                <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                  <span>Est. Cost</span>
                  <span>{(parseFloat(tradeAmount || "0") * parseFloat(w.currentPrice)).toFixed(8)} ETH</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button className="font-mono text-xs font-bold py-2.5 rounded-lg transition-all"
                    style={{ background: `${monthColor}20`, color: monthColor, border: `1px solid ${monthColor}30` }}>
                    BUY HASH
                  </button>
                  <button className="font-mono text-xs font-bold py-2.5 rounded-lg transition-all border border-border text-muted-foreground">
                    SELL HASH
                  </button>
                </div>

                <p className="font-mono text-[8px] text-muted-foreground text-center mt-2">
                  Trading requires a connected wallet with Base ETH. Connect MetaMask to trade.
                </p>
              </div>
            </div>

            {/* Price Info */}
            <div className="w-full rounded-xl border border-border p-3">
              <div className="font-mono text-[9px] tracking-[3px] text-muted-foreground mb-2">CURVE PARAMETERS</div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">Initial Price</span>
                  <span className="font-mono text-[10px]">0.01 ETH</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">Price Step</span>
                  <span className="font-mono text-[10px]">0.0000001 ETH / token</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">Current Supply</span>
                  <span className="font-mono text-[10px]">{formatTokens(w.totalSupply, 2)} HASH</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">Your Balance</span>
                  <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {formatTokens(balance)} HASH
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom bar */}
      <div className="fixed bottom-0 left-0 right-0 glass border-t border-border">
        <div className="mx-auto max-w-lg flex items-center justify-between px-4 py-2">
          <div className="font-mono text-[9px] text-muted-foreground">
            © SEBKLAEY · BSL-1.1
          </div>
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-1.5 rounded-full" style={{
              backgroundColor: w.humanVerified ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
            }} />
            <span className="font-mono text-[9px]" style={{
              color: w.humanVerified ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
            }}>
              {w.humanVerified ? "HUMAN VERIFIED" : "UNVERIFIED"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

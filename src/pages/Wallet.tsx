/**
 * Wallet Page — E-ME on-chain balance, send tokens, swap to USD, onramp, bonding curve chart.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { getOnChainBalance, getCurrentPrice, MINING_CONTRACT_ADDRESS, getMiningIdentityData } from "@/lib/mining-contract";
import { transferTokens, getUsdEstimate } from "@/lib/wallet-actions";
import { USDC_RECEIVER, WEB4_USD_CONTRACT, getWeb4UsdBalance, checkUsdcPayment, creditWeb4Usd, getWeb4Stats } from "@/lib/web4-usd";
import TradingChart from "@/components/TradingChart";

type WalletTab = "balance" | "send" | "onramp" | "swap" | "chart";

export default function Wallet() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();

  const [tab, setTab] = useState<WalletTab>("balance");
  const [balance, setBalance] = useState("0.0");
  const [price, setPrice] = useState("0");
  const [priceUsd, setPriceUsd] = useState(0);
  const [usdValue, setUsdValue] = useState(0);
  const [registered, setRegistered] = useState(false);

  // Send state
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: boolean; txHash?: string; error?: string } | null>(null);

  // Swap state
  const [swapAmount, setSwapAmount] = useState("");
  const [swapEstimate, setSwapEstimate] = useState<{ pricePerToken: number; totalUsd: number; priceEth: number } | null>(null);

  // Onramp state
  const [onrampAmount, setOnrampAmount] = useState("10");
  const [web4Balance, setWeb4Balance] = useState("0.0");
  const [onrampStatus, setOnrampStatus] = useState<"idle" | "waiting" | "detected" | "crediting" | "done" | "error">("idle");
  const [onrampTx, setOnrampTx] = useState<string | null>(null);
  const [onrampError, setOnrampError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const balanceNum = parseFloat(balance) || 0;

  // Fetch data
  useEffect(() => {
    if (!chain.userWalletAddress) return;

    const fetchAll = async () => {
      const [bal, identity, est] = await Promise.all([
        getOnChainBalance(chain.userWalletAddress),
        getMiningIdentityData(chain.userWalletAddress),
        getUsdEstimate(1),
      ]);
      setBalance(bal);
      setRegistered(identity?.registered || false);
      setPriceUsd(est.pricePerToken);
      setPrice(est.priceEth.toFixed(12));

      const balNum = parseFloat(bal) || 0;
      setUsdValue(est.pricePerToken * balNum);
    };

    fetchAll();
    const interval = setInterval(fetchAll, 15000);
    return () => clearInterval(interval);
  }, [chain.userWalletAddress]);

  // Swap estimate
  useEffect(() => {
    const amt = parseFloat(swapAmount);
    if (!amt || amt <= 0) {
      setSwapEstimate(null);
      return;
    }
    getUsdEstimate(amt).then(setSwapEstimate);
  }, [swapAmount]);

  // Fetch Web4 USD balance
  useEffect(() => {
    if (!chain.userWalletAddress) return;
    const fetch = async () => {
      const bal = await getWeb4UsdBalance(chain.userWalletAddress);
      setWeb4Balance(bal);
    };
    fetch();
    const iv = setInterval(fetch, 20000);
    return () => clearInterval(iv);
  }, [chain.userWalletAddress]);

  // Onramp: poll for USDC payment
  const startOnrampWatch = useCallback(() => {
    if (!chain.userWalletAddress) return;
    const amt = parseFloat(onrampAmount);
    if (!amt || amt <= 0) return;

    setOnrampStatus("waiting");
    setOnrampError(null);
    setOnrampTx(null);

    // Poll every 8s for USDC transfer
    pollRef.current = setInterval(async () => {
      const result = await checkUsdcPayment(chain.userWalletAddress, amt, 200);
      if (result.found) {
        if (pollRef.current) clearInterval(pollRef.current);
        setOnrampStatus("detected");

        // Auto-credit Web4 USD
        setOnrampStatus("crediting");
        const credit = await creditWeb4Usd(
          chain.userWalletAddress,
          result.amount || amt,
          chain.identityHash || "0x0000000000000000000000000000000000000000000000000000000000000000"
        );

        if (credit.success) {
          setOnrampStatus("done");
          setOnrampTx(credit.txHash || null);
          const newBal = await getWeb4UsdBalance(chain.userWalletAddress);
          setWeb4Balance(newBal);
        } else {
          setOnrampStatus("error");
          setOnrampError(credit.error || "Credit failed");
        }
      }
    }, 8000);
  }, [chain.userWalletAddress, chain.identityHash, onrampAmount]);

  // Cleanup poll on unmount
  useEffect(() => {
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const handleSend = useCallback(async () => {
    if (sending || !sendTo || !sendAmount) return;
    setSending(true);
    setSendResult(null);

    const result = await transferTokens(chain.userWalletAddress, sendTo, sendAmount);
    setSendResult(result);
    setSending(false);

    if (result.success) {
      const newBal = await getOnChainBalance(chain.userWalletAddress);
      setBalance(newBal);
      setSendTo("");
      setSendAmount("");
    }
  }, [chain.userWalletAddress, sendTo, sendAmount, sending]);

  const priceNum = priceUsd;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate("/")}
            className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Back
          </button>
          <div className="text-center">
            <div className="font-mono text-[8px] tracking-[5px] text-muted-foreground">OPENOS v0.1</div>
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-pink))" }}>
              E-ME Wallet
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/pool")}
              className="font-mono text-[9px] font-bold px-2 py-1 rounded-lg border transition-all hover:opacity-80"
              style={{
                borderColor: "hsl(var(--bloom-pink) / 0.3)",
                color: "hsl(var(--bloom-pink))",
                background: "hsl(var(--bloom-pink) / 0.08)",
              }}
            >
              🌊 Pool
            </button>
            <div className="font-mono text-[10px] px-2 py-1 rounded-lg border"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                color: "hsl(var(--bloom-cyan))",
                background: "hsl(var(--bloom-cyan) / 0.08)",
              }}
            >
              {chain.displayId || "—"}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-xl flex">
          {(["balance", "send", "onramp", "swap", "chart"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-[9px] font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(var(--bloom-cyan))" : "transparent",
              }}
            >
              {t === "balance" ? "💰 Balance" : t === "send" ? "↗ Send" : t === "onramp" ? "💵 Onramp" : t === "swap" ? "⇄ Swap" : "📈 Chart"}
            </button>
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-xl px-4 py-4 space-y-4">

        {/* ═══ BALANCE TAB ═══ */}
        {tab === "balance" && (
          <div className="space-y-4">
            {/* Main balance card */}
            <div
              className="rounded-2xl border p-6 text-center"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.06), hsl(var(--bloom-pink) / 0.03))",
              }}
            >
              <div className="font-mono text-[9px] tracking-[4px] uppercase mb-2" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                YOUR E-ME BALANCE
              </div>
              <div className="font-display text-5xl font-extrabold mb-1" style={{
                color: "hsl(var(--bloom-cyan))",
                textShadow: "0 0 40px hsl(var(--bloom-cyan) / 0.3)",
              }}>
                {balanceNum.toFixed(4)}
              </div>
              <div className="font-mono text-sm font-bold mb-3" style={{ color: "hsl(var(--bloom-pink))" }}>
                HASH
              </div>
              <div className="font-mono text-lg font-semibold" style={{ color: "hsl(var(--bloom-gold))" }}>
                ≈ ${usdValue.toFixed(2)} USD
              </div>
            </div>

            {/* Market info */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Price", value: `$${priceNum.toFixed(6)}`, color: "hsl(var(--bloom-cyan))" },
                { label: "Balance", value: `${balanceNum.toFixed(2)} E-ME`, color: "hsl(var(--bloom-pink))" },
                { label: "Status", value: registered ? "REGISTERED" : "PENDING", color: "hsl(var(--bloom-gold))" },
              ].map(s => (
                <div key={s.label} className="rounded-xl border p-3 text-center" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="font-mono text-[9px] tracking-wider text-muted-foreground mb-1">{s.label.toUpperCase()}</div>
                  <div className="font-mono text-sm font-bold" style={{ color: s.color }}>{s.value}</div>
                </div>
              ))}
            </div>

            {/* Wallet details */}
            <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-2">WALLET DETAILS</div>
              
              {/* Full address with copy */}
              <div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1">Address</div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 font-mono text-[11px] break-all select-all rounded-lg px-3 py-2 border"
                    style={{
                      borderColor: "hsl(var(--bloom-cyan) / 0.15)",
                      background: "hsl(var(--bloom-cyan) / 0.04)",
                      color: "hsl(var(--bloom-cyan))",
                    }}
                  >
                    {chain.userWalletAddress || "—"}
                  </div>
                  <button
                    onClick={() => {
                      if (chain.userWalletAddress) {
                        navigator.clipboard.writeText(chain.userWalletAddress);
                      }
                    }}
                    className="shrink-0 font-mono text-[9px] font-bold px-3 py-2 rounded-lg border transition-all active:scale-95"
                    style={{
                      borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                      background: "hsl(var(--bloom-cyan) / 0.1)",
                      color: "hsl(var(--bloom-cyan))",
                    }}
                  >
                    COPY
                  </button>
                </div>
              </div>

              {/* Contract address with copy */}
              <div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1">Contract</div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 font-mono text-[11px] break-all select-all rounded-lg px-3 py-2 border"
                    style={{
                      borderColor: "hsl(var(--bloom-pink) / 0.15)",
                      background: "hsl(var(--bloom-pink) / 0.04)",
                      color: "hsl(var(--bloom-pink) / 0.8)",
                    }}
                  >
                    {MINING_CONTRACT_ADDRESS}
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(MINING_CONTRACT_ADDRESS)}
                    className="shrink-0 font-mono text-[9px] font-bold px-3 py-2 rounded-lg border transition-all active:scale-95"
                    style={{
                      borderColor: "hsl(var(--bloom-pink) / 0.3)",
                      background: "hsl(var(--bloom-pink) / 0.1)",
                      color: "hsl(var(--bloom-pink))",
                    }}
                  >
                    COPY
                  </button>
                </div>
              </div>

              {/* Other details */}
              {[
                { label: "Network", value: "Base Mainnet" },
                { label: "Satoshi Month", value: chain.satoshiMonth || "—" },
              ].map(r => (
                <div key={r.label} className="flex justify-between">
                  <span className="font-mono text-[10px] text-muted-foreground">{r.label}</span>
                  <span className="font-mono text-[10px]" style={{ color: "hsl(var(--bloom-cyan) / 0.8)" }}>{r.value}</span>
                </div>
              ))}

              {chain.userWalletAddress && (
                <a
                  href={`https://basescan.org/address/${chain.userWalletAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center font-mono text-[10px] mt-2 py-1.5 rounded-lg border transition-colors hover:text-foreground"
                  style={{
                    borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                    color: "hsl(var(--bloom-cyan) / 0.7)",
                  }}
                >
                  View on BaseScan ↗
                </a>
              )}
            </div>
          </div>
        )}

        {/* ═══ SEND TAB ═══ */}
        {tab === "send" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-5"
              style={{
                borderColor: "hsl(var(--bloom-pink) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.04), transparent)",
              }}
            >
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-4" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                SEND E-ME TOKENS
              </div>

              <div className="space-y-3">
                <div>
                  <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Recipient Address</label>
                  <input
                    type="text"
                    value={sendTo}
                    onChange={e => setSendTo(e.target.value)}
                    placeholder="0x…"
                    className="w-full bg-background border rounded-lg px-3 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    style={{ borderColor: "hsl(var(--border))" }}
                  />
                </div>

                <div>
                  <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Amount</label>
                  <div className="relative">
                    <input
                      type="number"
                      value={sendAmount}
                      onChange={e => setSendAmount(e.target.value)}
                      placeholder="0.00"
                      step="0.001"
                      className="w-full bg-background border rounded-lg px-3 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 pr-20"
                      style={{ borderColor: "hsl(var(--border))" }}
                    />
                    <button
                      onClick={() => setSendAmount(balance)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] font-bold px-2 py-0.5 rounded"
                      style={{
                        background: "hsl(var(--bloom-pink) / 0.15)",
                        color: "hsl(var(--bloom-pink))",
                      }}
                    >
                      MAX
                    </button>
                  </div>
                  <div className="font-mono text-[9px] text-muted-foreground mt-1">
                    Available: {balanceNum.toFixed(4)} HASH
                  </div>
                </div>

                <button
                  onClick={handleSend}
                  disabled={sending || !sendTo || !sendAmount}
                  className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg transition-all"
                  style={{
                    background: sendTo && sendAmount && !sending
                      ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))"
                      : "hsl(var(--muted))",
                    color: sendTo && sendAmount ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
                    opacity: sendTo && sendAmount && !sending ? 1 : 0.5,
                    cursor: sendTo && sendAmount && !sending ? "pointer" : "default",
                  }}
                >
                  {sending ? "⟳ SENDING…" : "↗ SEND E-ME"}
                </button>

                {sendResult && (
                  <div
                    className="rounded-lg p-3 font-mono text-[10px]"
                    style={{
                      background: sendResult.success ? "hsl(var(--bloom-cyan) / 0.08)" : "hsl(var(--destructive) / 0.08)",
                      border: `1px solid ${sendResult.success ? "hsl(var(--bloom-cyan) / 0.2)" : "hsl(var(--destructive) / 0.2)"}`,
                      color: sendResult.success ? "hsl(var(--bloom-cyan))" : "hsl(var(--destructive))",
                    }}
                  >
                    {sendResult.success ? (
                      <>
                        ✓ Sent successfully!{" "}
                        <a
                          href={`https://basescan.org/tx/${sendResult.txHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          View TX ↗
                        </a>
                      </>
                    ) : (
                      `✗ ${sendResult.error}`
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ═══ ONRAMP TAB ═══ */}
        {tab === "onramp" && (
          <div className="space-y-4">
            {/* Web4 USD Balance */}
            <div
              className="rounded-2xl border p-5 text-center"
              style={{
                borderColor: "hsl(var(--bloom-gold) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-gold) / 0.06), hsl(var(--bloom-cyan) / 0.03))",
              }}
            >
              <div className="font-mono text-[9px] tracking-[4px] uppercase mb-2" style={{ color: "hsl(var(--bloom-gold) / 0.7)" }}>
                YOUR WEB4 USD BALANCE
              </div>
              <div className="font-display text-4xl font-extrabold mb-1" style={{
                color: "hsl(var(--bloom-gold))",
                textShadow: "0 0 30px hsl(var(--bloom-gold) / 0.3)",
              }}>
                ${parseFloat(web4Balance).toFixed(2)}
              </div>
              <div className="font-mono text-xs font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                WEB4 USD
              </div>
            </div>

            {/* Onramp Card */}
            <div
              className="rounded-2xl border p-5"
              style={{
                borderColor: "hsl(var(--bloom-gold) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-gold) / 0.04), transparent)",
              }}
            >
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-4" style={{ color: "hsl(var(--bloom-gold) / 0.7)" }}>
                USDC → WEB4 USD ONRAMP
              </div>

              <p className="font-mono text-[10px] text-muted-foreground mb-4 leading-relaxed">
                Sende USDC auf Base an die Adresse unten. Das System erkennt die Zahlung automatisch und schreibt dir Web4 USD gut.
              </p>

              {/* Amount input */}
              <div className="mb-4">
                <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Betrag (USDC)</label>
                <input
                  type="number"
                  value={onrampAmount}
                  onChange={e => setOnrampAmount(e.target.value)}
                  placeholder="10"
                  step="1"
                  min="1"
                  className="w-full bg-background border rounded-lg px-3 py-2.5 font-mono text-lg font-bold text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1"
                  style={{ borderColor: "hsl(var(--border))" }}
                  disabled={onrampStatus === "waiting" || onrampStatus === "crediting"}
                />
              </div>

              {/* Payment address */}
              <div className="mb-4">
                <div className="font-mono text-[10px] text-muted-foreground mb-1">Sende USDC (Base) an:</div>
                <div className="flex items-center gap-2">
                  <div
                    className="flex-1 font-mono text-[11px] break-all select-all rounded-lg px-3 py-2.5 border"
                    style={{
                      borderColor: "hsl(var(--bloom-gold) / 0.2)",
                      background: "hsl(var(--bloom-gold) / 0.05)",
                      color: "hsl(var(--bloom-gold))",
                    }}
                  >
                    {USDC_RECEIVER}
                  </div>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(USDC_RECEIVER);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="shrink-0 font-mono text-[9px] font-bold px-3 py-2.5 rounded-lg border transition-all active:scale-95"
                    style={{
                      borderColor: "hsl(var(--bloom-gold) / 0.3)",
                      background: copied ? "hsl(var(--bloom-cyan) / 0.2)" : "hsl(var(--bloom-gold) / 0.1)",
                      color: copied ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-gold))",
                    }}
                  >
                    {copied ? "✓" : "COPY"}
                  </button>
                </div>
              </div>

              {/* Info badges */}
              <div className="grid grid-cols-2 gap-2 mb-4">
                <div className="rounded-lg border p-2 text-center" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="font-mono text-[8px] text-muted-foreground">NETZWERK</div>
                  <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>Base Mainnet</div>
                </div>
                <div className="rounded-lg border p-2 text-center" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="font-mono text-[8px] text-muted-foreground">TOKEN</div>
                  <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>USDC</div>
                </div>
              </div>

              {/* Contract info */}
              <div className="rounded-lg border p-3 mb-4 space-y-1" style={{ borderColor: "hsl(var(--border))", background: "hsl(var(--muted) / 0.3)" }}>
                <div className="flex justify-between font-mono text-[9px]">
                  <span className="text-muted-foreground">Web4 USD Contract</span>
                  <span className="break-all" style={{ color: "hsl(var(--bloom-gold) / 0.7)" }}>{WEB4_USD_CONTRACT.slice(0, 10)}…{WEB4_USD_CONTRACT.slice(-8)}</span>
                </div>
                <div className="flex justify-between font-mono text-[9px]">
                  <span className="text-muted-foreground">Rate</span>
                  <span style={{ color: "hsl(var(--bloom-gold))" }}>1 USDC = 1 Web4 USD</span>
                </div>
                <div className="flex justify-between font-mono text-[9px]">
                  <span className="text-muted-foreground">Fee</span>
                  <span className="text-muted-foreground">Gasless (System)</span>
                </div>
              </div>

              {/* Action button */}
              {onrampStatus === "idle" && (
                <button
                  onClick={startOnrampWatch}
                  disabled={!onrampAmount || parseFloat(onrampAmount) <= 0}
                  className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg transition-all"
                  style={{
                    background: onrampAmount && parseFloat(onrampAmount) > 0
                      ? "linear-gradient(135deg, hsl(var(--bloom-gold)), hsl(var(--bloom-cyan)))"
                      : "hsl(var(--muted))",
                    color: onrampAmount ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
                    opacity: onrampAmount && parseFloat(onrampAmount) > 0 ? 1 : 0.5,
                  }}
                >
                  💵 ZAHLUNG GESENDET — ERKENNUNG STARTEN
                </button>
              )}

              {onrampStatus === "waiting" && (
                <div className="text-center space-y-2">
                  <div className="flex items-center justify-center gap-2">
                    <div className="h-2 w-2 rounded-full animate-pulse" style={{ backgroundColor: "hsl(var(--bloom-gold))", boxShadow: "0 0 8px hsl(var(--bloom-gold))" }} />
                    <span className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>
                      WARTE AUF USDC ZAHLUNG…
                    </span>
                  </div>
                  <p className="font-mono text-[9px] text-muted-foreground">
                    Sende {onrampAmount} USDC an die Adresse oben. Erkennung läuft automatisch.
                  </p>
                  <button
                    onClick={() => {
                      if (pollRef.current) clearInterval(pollRef.current);
                      setOnrampStatus("idle");
                    }}
                    className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Abbrechen
                  </button>
                </div>
              )}

              {onrampStatus === "detected" && (
                <div className="text-center font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  ✓ ZAHLUNG ERKANNT — VERARBEITUNG…
                </div>
              )}

              {onrampStatus === "crediting" && (
                <div className="text-center space-y-1">
                  <div className="font-mono text-[10px] font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>
                    ⟳ WEB4 USD WERDEN GUTGESCHRIEBEN…
                  </div>
                  <p className="font-mono text-[9px] text-muted-foreground">On-Chain Transaktion wird gesendet</p>
                </div>
              )}

              {onrampStatus === "done" && (
                <div className="rounded-lg p-3 text-center" style={{
                  background: "hsl(var(--bloom-cyan) / 0.08)",
                  border: "1px solid hsl(var(--bloom-cyan) / 0.2)",
                }}>
                  <div className="font-mono text-[10px] font-bold mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    ✓ WEB4 USD GUTGESCHRIEBEN!
                  </div>
                  {onrampTx && (
                    <a
                      href={`https://basescan.org/tx/${onrampTx}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors"
                    >
                      TX: {onrampTx.slice(0, 16)}… ↗
                    </a>
                  )}
                  <button
                    onClick={() => setOnrampStatus("idle")}
                    className="block mx-auto mt-2 font-mono text-[9px] px-4 py-1 rounded-lg border transition-colors"
                    style={{ borderColor: "hsl(var(--bloom-gold) / 0.3)", color: "hsl(var(--bloom-gold))" }}
                  >
                    Neue Zahlung
                  </button>
                </div>
              )}

              {onrampStatus === "error" && (
                <div className="rounded-lg p-3 text-center" style={{
                  background: "hsl(var(--destructive) / 0.08)",
                  border: "1px solid hsl(var(--destructive) / 0.2)",
                }}>
                  <div className="font-mono text-[10px] font-bold mb-1" style={{ color: "hsl(var(--destructive))" }}>
                    ✗ {onrampError}
                  </div>
                  <button
                    onClick={() => setOnrampStatus("idle")}
                    className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors mt-1"
                  >
                    Erneut versuchen
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ═══ SWAP TAB ═══ */}
        {tab === "swap" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-5"
              style={{
                borderColor: "hsl(var(--bloom-gold) / 0.2)",
                background: "linear-gradient(135deg, hsl(var(--bloom-gold) / 0.04), transparent)",
              }}
            >
              <div className="font-mono text-[9px] tracking-[3px] uppercase mb-4" style={{ color: "hsl(var(--bloom-gold) / 0.7)" }}>
                SWAP E-ME → USD
              </div>

              {/* From */}
              <div className="rounded-xl border p-4 mb-2" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-[10px] text-muted-foreground">You Pay</span>
                  <span className="font-mono text-[10px] text-muted-foreground">Balance: {balanceNum.toFixed(4)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={swapAmount}
                    onChange={e => setSwapAmount(e.target.value)}
                    placeholder="0.00"
                    step="0.001"
                    className="flex-1 bg-transparent text-xl font-display font-bold text-foreground placeholder:text-muted-foreground focus:outline-none"
                  />
                  <div className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg" style={{
                    background: "hsl(var(--bloom-cyan) / 0.1)",
                    color: "hsl(var(--bloom-cyan))",
                  }}>
                    HASH
                  </div>
                </div>
              </div>

              {/* Arrow */}
              <div className="flex justify-center my-1">
                <div className="h-8 w-8 rounded-full border flex items-center justify-center" style={{
                  borderColor: "hsl(var(--bloom-gold) / 0.3)",
                  background: "hsl(var(--bloom-gold) / 0.08)",
                  color: "hsl(var(--bloom-gold))",
                }}>
                  ↓
                </div>
              </div>

              {/* To */}
              <div className="rounded-xl border p-4 mb-3" style={{ borderColor: "hsl(var(--border))" }}>
                <div className="flex justify-between mb-2">
                  <span className="font-mono text-[10px] text-muted-foreground">You Receive</span>
                  <span className="font-mono text-[10px] text-muted-foreground">Bonding Curve Rate</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-xl font-display font-bold" style={{ color: "hsl(var(--bloom-gold))" }}>
                    {swapEstimate ? `$${swapEstimate.totalUsd.toFixed(4)}` : "$0.00"}
                  </span>
                  <div className="font-mono text-xs font-bold px-3 py-1.5 rounded-lg" style={{
                    background: "hsl(var(--bloom-gold) / 0.1)",
                    color: "hsl(var(--bloom-gold))",
                  }}>
                    USD
                  </div>
                </div>
              </div>

              {/* Rate info */}
              {swapEstimate && (
                <div className="rounded-lg p-3 mb-3 space-y-1" style={{
                  background: "hsl(var(--muted) / 0.5)",
                }}>
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-muted-foreground">Rate</span>
                    <span style={{ color: "hsl(var(--bloom-gold))" }}>1 HASH = ${swapEstimate.pricePerToken.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-muted-foreground">Slippage</span>
                    <span className="text-muted-foreground">AMM Bonding Curve</span>
                  </div>
                  <div className="flex justify-between font-mono text-[10px]">
                    <span className="text-muted-foreground">Fee</span>
                    <span className="text-muted-foreground">0.3%</span>
                  </div>
                </div>
              )}

              <button
                disabled
                className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg"
                style={{
                  background: "hsl(var(--muted))",
                  color: "hsl(var(--muted-foreground))",
                  opacity: 0.6,
                  cursor: "default",
                }}
              >
                SWAP COMING SOON — LIQUIDITY POOL PENDING
              </button>

              <p className="font-mono text-[9px] text-muted-foreground mt-3 text-center leading-relaxed">
                Swap uses the AMM bonding curve with automatic market maker liquidity.
                Price increases with total supply — early miners get better rates.
              </p>
            </div>
          </div>
        )}

        {/* ═══ CHART TAB ═══ */}
        {tab === "chart" && (
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-5"
              style={{
                borderColor: "hsl(var(--bloom-cyan) / 0.15)",
                background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.03), transparent)",
              }}
            >
              <TradingChart />
            </div>

            {/* Market stats below chart */}
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Token Price (ETH)", value: `${price} ETH`, color: "hsl(var(--bloom-cyan))" },
                { label: "Token Price (USD)", value: `$${priceNum.toFixed(6)}`, color: "hsl(var(--bloom-gold))" },
                { label: "Your Balance", value: `${balanceNum.toFixed(2)} E-ME`, color: "hsl(var(--bloom-pink))" },
                { label: "Your Value (USD)", value: `$${usdValue.toFixed(4)}`, color: "hsl(var(--bloom-cyan))" },
              ].map(s => (
                <div key={s.label} className="rounded-xl border p-3" style={{ borderColor: "hsl(var(--border))" }}>
                  <div className="font-mono text-[9px] text-muted-foreground mb-1">{s.label}</div>
                  <div className="font-mono text-xs font-bold" style={{ color: s.color }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

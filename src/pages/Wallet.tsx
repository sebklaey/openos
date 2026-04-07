/**
 * Wallet Page — E-ME on-chain balance, pay (QR), swap, bonding curve chart.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { getOnChainBalance, getCurrentPrice, MINING_CONTRACT_ADDRESS, getMiningIdentityData } from "@/lib/mining-contract";
import { transferTokens, getUsdEstimate } from "@/lib/wallet-actions";
import TradingChart from "@/components/TradingChart";
import { QRCodeSVG } from "qrcode.react";

type WalletTab = "balance" | "pay" | "swap" | "chart";
type PayMode = "show" | "scan" | "confirm";

export default function Wallet() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();

  const [tab, setTab] = useState<WalletTab>("balance");
  const [balance, setBalance] = useState("0.0");
  const [price, setPrice] = useState("0");
  const [priceUsd, setPriceUsd] = useState(0);
  const [usdValue, setUsdValue] = useState(0);
  const [registered, setRegistered] = useState(false);

  // Pay state
  const [payMode, setPayMode] = useState<PayMode>("show");
  const [sendTo, setSendTo] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: boolean; txHash?: string; error?: string } | null>(null);
  const [scannedAddress, setScannedAddress] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Swap state
  const [swapAmount, setSwapAmount] = useState("");
  const [swapEstimate, setSwapEstimate] = useState<{ pricePerToken: number; totalUsd: number; priceEth: number } | null>(null);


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



  // ── Camera QR scanner ──
  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    setScannedAddress("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 640 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // Poll for QR codes using BarcodeDetector (available in Chrome/Edge/Safari)
      if ("BarcodeDetector" in window) {
        const detector = new (window as any).BarcodeDetector({ formats: ["qr_code"] });
        scanIntervalRef.current = setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            for (const barcode of barcodes) {
              const raw: string = barcode.rawValue || "";
              // Extract ethereum address from QR (supports "ethereum:0x..." or plain "0x...")
              const match = raw.match(/(?:ethereum:)?(0x[a-fA-F0-9]{40})/);
              if (match) {
                setScannedAddress(match[1]);
                break;
              }
            }
          } catch {}
        }, 500);
      }
    } catch (err) {
      console.warn("[Pay] Camera access failed:", err);
    }
  }, [stopCamera]);

  // Cleanup camera on unmount or tab change
  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);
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
          {(["balance", "pay", "swap", "chart"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-[9px] font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(var(--bloom-cyan))" : "transparent",
              }}
            >
              {t === "balance" ? "💰 Balance" : t === "pay" ? "📱 Pay" : t === "swap" ? "⇄ Swap" : "📈 Chart"}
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

        {/* ═══ PAY TAB ═══ */}
        {tab === "pay" && (
          <div className="space-y-4">
            {/* Mode selector */}
            <div className="flex gap-2">
              {(["show", "scan", "confirm"] as const).map(m => (
                <button
                  key={m}
                  onClick={() => {
                    setPayMode(m);
                    if (m !== "scan") stopCamera();
                    if (m === "scan") startCamera();
                  }}
                  className="flex-1 py-2 font-mono text-[9px] font-bold tracking-wider rounded-lg border transition-all"
                  style={{
                    borderColor: payMode === m ? "hsl(var(--bloom-pink))" : "hsl(var(--border))",
                    background: payMode === m ? "hsl(var(--bloom-pink) / 0.1)" : "transparent",
                    color: payMode === m ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                  }}
                >
                  {m === "show" ? "📲 Mein QR" : m === "scan" ? "📷 Scannen" : "💸 Senden"}
                </button>
              ))}
            </div>

            {/* SHOW MY QR */}
            {payMode === "show" && (
              <div
                className="rounded-2xl border p-6 text-center space-y-4"
                style={{
                  borderColor: "hsl(var(--bloom-pink) / 0.2)",
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.04), transparent)",
                }}
              >
                <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  ZEIGE DIESEN QR ZUM EMPFANGEN
                </div>

                {chain.userWalletAddress && (
                  <div className="flex justify-center">
                    <div className="bg-white p-4 rounded-2xl shadow-lg">
                      <QRCodeSVG
                        value={`ethereum:${chain.userWalletAddress}`}
                        size={200}
                        level="H"
                        bgColor="#ffffff"
                        fgColor="#0b0d11"
                      />
                    </div>
                  </div>
                )}

                <div className="font-mono text-[10px] break-all select-all rounded-lg px-3 py-2 border" style={{
                  borderColor: "hsl(var(--bloom-cyan) / 0.15)",
                  background: "hsl(var(--bloom-cyan) / 0.04)",
                  color: "hsl(var(--bloom-cyan))",
                }}>
                  {chain.userWalletAddress || "—"}
                </div>

                <button
                  onClick={() => chain.userWalletAddress && navigator.clipboard.writeText(chain.userWalletAddress)}
                  className="font-mono text-[9px] font-bold px-4 py-2 rounded-lg border transition-all active:scale-95"
                  style={{
                    borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                    background: "hsl(var(--bloom-cyan) / 0.1)",
                    color: "hsl(var(--bloom-cyan))",
                  }}
                >
                  📋 ADRESSE KOPIEREN
                </button>
              </div>
            )}

            {/* SCAN QR */}
            {payMode === "scan" && (
              <div
                className="rounded-2xl border p-5 space-y-4"
                style={{
                  borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                  background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.04), transparent)",
                }}
              >
                <div className="font-mono text-[9px] tracking-[3px] uppercase text-center" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                  📷 QR-CODE SCANNEN
                </div>

                <div className="relative rounded-xl overflow-hidden border" style={{ borderColor: "hsl(var(--bloom-cyan) / 0.3)" }}>
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full aspect-square object-cover bg-black"
                  />
                  {/* Scan overlay */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-48 border-2 rounded-2xl" style={{
                      borderColor: "hsl(var(--bloom-cyan) / 0.6)",
                      boxShadow: "0 0 20px hsl(var(--bloom-cyan) / 0.2)",
                    }} />
                  </div>
                  <canvas ref={canvasRef} className="hidden" />
                </div>

                {scannedAddress && (
                  <div className="space-y-2">
                    <div className="font-mono text-[9px] tracking-wider uppercase" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                      ✓ ADRESSE ERKANNT
                    </div>
                    <div className="font-mono text-[10px] break-all rounded-lg px-3 py-2 border" style={{
                      borderColor: "hsl(var(--bloom-cyan) / 0.3)",
                      background: "hsl(var(--bloom-cyan) / 0.08)",
                      color: "hsl(var(--bloom-cyan))",
                    }}>
                      {scannedAddress}
                    </div>
                    <button
                      onClick={() => {
                        setSendTo(scannedAddress);
                        setPayMode("confirm");
                        stopCamera();
                      }}
                      className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg transition-all"
                      style={{
                        background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                        color: "hsl(var(--bloom-dark))",
                      }}
                    >
                      💸 AN DIESE ADRESSE SENDEN
                    </button>
                  </div>
                )}

                <p className="font-mono text-[9px] text-muted-foreground text-center leading-relaxed">
                  Halte die Kamera auf den QR-Code des Empfängers
                </p>
              </div>
            )}

            {/* CONFIRM & SEND */}
            {payMode === "confirm" && (
              <div
                className="rounded-2xl border p-5 space-y-4"
                style={{
                  borderColor: "hsl(var(--bloom-pink) / 0.2)",
                  background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.04), transparent)",
                }}
              >
                <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  💸 ZAHLUNG BESTÄTIGEN
                </div>

                <div>
                  <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Empfänger</label>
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
                  <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Betrag</label>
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
                    Verfügbar: {balanceNum.toFixed(4)} HASH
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
                  }}
                >
                  {sending ? "⟳ SENDE…" : "💸 JETZT SENDEN"}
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
                        ✓ Erfolgreich gesendet!{" "}
                        <a
                          href={`https://basescan.org/tx/${sendResult.txHash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline"
                        >
                          TX anzeigen ↗
                        </a>
                      </>
                    ) : (
                      `✗ ${sendResult.error}`
                    )}
                  </div>
                )}
              </div>
            )}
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
                onClick={() => navigate("/pool")}
                className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg transition-all"
                style={{
                  background: "linear-gradient(135deg, hsl(var(--bloom-gold)), hsl(var(--bloom-cyan)))",
                  color: "hsl(var(--bloom-dark))",
                }}
              >
                🌊 LIQUIDITY POOL ÖFFNEN
              </button>

              <p className="font-mono text-[9px] text-muted-foreground mt-3 text-center leading-relaxed">
                Swap über den Web4 Liquidity Pool mit bevölkerungsskalierter Bonding Curve.
                Preis steigt mit der Adoption — frühe Miner profitieren.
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

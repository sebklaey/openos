/**
 * Wallet Page — E-ME on-chain balance, pay (QR), swap, bonding curve chart.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { getOnChainBalance, getCurrentPrice, MINING_CONTRACT_ADDRESS, getMiningIdentityData } from "@/lib/mining-contract";
import { transferTokens, getUsdEstimate } from "@/lib/wallet-actions";
import { getUserActivity, shortenAddress, formatTimestamp, type WalletTransaction } from "@/lib/wallet-activity";

import { QRCodeSVG } from "qrcode.react";

type WalletTab = "balance" | "pay";
type PayMode = "show" | "scan" | "confirm";

export default function Wallet() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefillTo = searchParams.get("to") || "";
  const prefillAmount = searchParams.get("amount") || "";

  const [tab, setTab] = useState<WalletTab>(prefillTo ? "pay" : "balance");
  const [balance, setBalance] = useState("0.0");
  const [priceUsd, setPriceUsd] = useState(0);
  const [usdValue, setUsdValue] = useState(0);
  const [registered, setRegistered] = useState(false);

  // Pay state
  const [payMode, setPayMode] = useState<PayMode>(prefillTo ? "confirm" : "show");
  const [sendTo, setSendTo] = useState(prefillTo);
  const [sendAmount, setSendAmount] = useState(prefillAmount);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: boolean; txHash?: string; error?: string } | null>(null);
  const [scannedAddress, setScannedAddress] = useState("");
  const [activity, setActivity] = useState<WalletTransaction[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

      const balNum = parseFloat(bal) || 0;
      setUsdValue(est.pricePerToken * balNum);
    };

    fetchAll();
    const interval = setInterval(fetchAll, 15000);
    return () => clearInterval(interval);
  }, [chain.userWalletAddress]);

  // Fetch activity
  useEffect(() => {
    if (!chain.userWalletAddress) return;
    setActivityLoading(true);
    getUserActivity(chain.userWalletAddress).then(txs => {
      setActivity(txs);
      setActivityLoading(false);
    });
    const interval = setInterval(() => {
      getUserActivity(chain.userWalletAddress).then(setActivity);
    }, 30000);
    return () => clearInterval(interval);
  }, [chain.userWalletAddress]);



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
            <button
              onClick={() => navigate("/embed")}
              className="font-mono text-[9px] font-bold px-2 py-1 rounded-lg border transition-all hover:opacity-80"
              style={{
                borderColor: "hsl(var(--bloom-gold) / 0.3)",
                color: "hsl(var(--bloom-gold))",
                background: "hsl(var(--bloom-gold) / 0.08)",
              }}
            >
              🔌 Embed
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
          {(["balance", "pay"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-[9px] font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(var(--bloom-cyan))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(var(--bloom-cyan))" : "transparent",
              }}
            >
              {t === "balance" ? "💰 Balance" : "💳 KLAEY Pay"}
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
            {/* Live Activity */}
            <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: "hsl(var(--border))" }}>
              <div className="flex items-center justify-between mb-1">
                <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground">
                  ⚡ LIVE ACTIVITY
                </div>
                {activityLoading && (
                  <div className="font-mono text-[8px] animate-pulse" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    SYNCING…
                  </div>
                )}
              </div>

              {activity.length === 0 && !activityLoading && (
                <div className="font-mono text-[10px] text-muted-foreground text-center py-4">
                  Keine Transaktionen gefunden
                </div>
              )}

              <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                {activity.map((tx, i) => (
                  <a
                    key={`${tx.txHash}-${i}`}
                    href={`https://basescan.org/tx/${tx.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg px-3 py-2.5 border transition-colors hover:bg-muted/30"
                    style={{ borderColor: "hsl(var(--border) / 0.5)" }}
                  >
                    {/* Icon */}
                    <div className="text-base shrink-0">
                      {tx.type === "mint" ? "⛏️" : tx.type === "send" ? "📤" : tx.type === "receive" ? "📥" : "🔄"}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="font-mono text-[10px] font-bold" style={{
                        color: tx.type === "mint" ? "hsl(var(--bloom-gold))"
                          : tx.type === "receive" ? "hsl(var(--bloom-cyan))"
                          : tx.type === "send" ? "hsl(var(--bloom-pink))"
                          : "hsl(var(--foreground))",
                      }}>
                        {tx.type === "mint" ? "Mining Reward" : tx.type === "send" ? "Gesendet" : tx.type === "receive" ? "Empfangen" : "Transaktion"}
                      </div>
                      <div className="font-mono text-[9px] text-muted-foreground truncate">
                        {tx.type === "mint" ? "Crystallization" : shortenAddress(tx.counterparty)}
                      </div>
                    </div>

                    {/* Amount */}
                    <div className="text-right shrink-0">
                      <div className="font-mono text-[10px] font-bold" style={{
                        color: tx.type === "send" ? "hsl(var(--bloom-pink))" : "hsl(var(--bloom-cyan))",
                      }}>
                        {tx.type === "send" ? "-" : "+"}{parseFloat(tx.amount).toFixed(2)}
                      </div>
                      <div className="font-mono text-[8px] text-muted-foreground">
                        {formatTimestamp(tx.timestamp)}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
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


      </div>
    </div>
  );
}

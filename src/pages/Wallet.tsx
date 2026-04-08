/**
 * Wallet Page — E-ME on-chain balance, pay (QR), swap, bonding curve chart.
 */
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import ThemeToggle from "@/components/ThemeToggle";
import AppFooter from "@/components/AppFooter";
import { getOnChainBalance, getCurrentPrice, MINING_CONTRACT_ADDRESS, getMiningIdentityData } from "@/lib/mining-contract";
import { transferTokens, getUsdEstimate } from "@/lib/wallet-actions";
import { subscribeHashLedgerUpdates } from "@/lib/hash-ledger-sync";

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
  const [resolvedAddress, setResolvedAddress] = useState(prefillTo);
  const [resolveError, setResolveError] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: boolean; txHash?: string; error?: string } | null>(null);
  const [scannedAddress, setScannedAddress] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);


  const balanceNum = parseFloat(balance) || 0;

  const refreshWalletData = useCallback(async () => {
    if (!chain.userWalletAddress) return;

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
  }, [chain.userWalletAddress]);

  // Fetch data
  useEffect(() => {
    if (!chain.userWalletAddress) return;

    void refreshWalletData();
    const interval = setInterval(() => {
      void refreshWalletData();
    }, 15000);
    const unsubscribe = subscribeHashLedgerUpdates(({ addresses }) => {
      const walletAddress = chain.userWalletAddress.toLowerCase();
      if (addresses.length > 0 && !addresses.includes(walletAddress)) return;
      void refreshWalletData();
    });

    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, [chain.userWalletAddress, refreshWalletData]);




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
  // Resolve address when sendTo changes
  useEffect(() => {
    const trimmed = sendTo.trim();
    if (!trimmed) {
      setResolvedAddress("");
      setResolveError("");
      return;
    }
    if (trimmed.startsWith("0x") && trimmed.length === 42) {
      setResolvedAddress(trimmed);
      setResolveError("");
    } else {
      setResolvedAddress("");
      setResolveError("Enter a valid 0x address");
    }
  }, [sendTo]);

  const handleSend = useCallback(async () => {
    if (sending || !resolvedAddress || !sendAmount) return;
    setSending(true);
    setSendResult(null);

    const result = await transferTokens(chain.userWalletAddress, resolvedAddress, sendAmount);
    setSendResult(result);
    setSending(false);

    if (result.success) {
      await refreshWalletData();
      setSendTo("");
      setSendAmount("");
      setResolvedAddress("");
    }
  }, [chain.userWalletAddress, refreshWalletData, resolvedAddress, sendAmount, sending]);

  const priceNum = priceUsd;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <button
            onClick={() => navigate("/")}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Back
          </button>
          <div className="text-center">
            <div className="text-[10px] font-medium text-muted-foreground">OpenOS</div>
            <div className="text-sm font-semibold tracking-wide text-foreground">
              E-ME Wallet
            </div>
          </div>
           <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              onClick={() => navigate("/embed")}
              className="text-[9px] font-medium px-2 py-1 rounded-xl border border-primary/30 bg-primary/8 text-primary transition-all hover:bg-primary/15 active:scale-95"
            >
              Embed
            </button>
            <div className="font-mono text-[10px] px-2 py-1 rounded-lg bg-secondary text-secondary-foreground">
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
              className={`flex-1 py-2.5 text-[10px] font-medium tracking-wide transition-all border-b-2 ${
                tab === t
                  ? "text-primary border-primary"
                  : "text-muted-foreground border-transparent hover:text-foreground"
              }`}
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
            <div className="bank-card-elevated p-6 text-center">
              <div className="text-[10px] font-medium tracking-wide uppercase mb-2 text-muted-foreground">
                Your E-ME Balance
              </div>
              <div className="font-display text-5xl font-bold mb-1 text-foreground">
                {balanceNum.toFixed(4)}
              </div>
              <div className="text-sm font-semibold mb-3 text-primary">
                HASH
              </div>
              <div className="font-mono text-lg font-semibold text-accent">
                ≈ ${usdValue.toFixed(2)} USD
              </div>
            </div>

            {/* Market info */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Price", value: `$${priceNum.toFixed(6)}`, cls: "text-accent" },
                { label: "Balance", value: `${balanceNum.toFixed(2)} E-ME`, cls: "text-primary" },
                { label: "Status", value: registered ? "REGISTERED" : "PENDING", cls: "text-foreground" },
              ].map(s => (
                <div key={s.label} className="bank-card p-3 text-center">
                  <div className="text-[9px] font-medium tracking-wider text-muted-foreground mb-1">{s.label.toUpperCase()}</div>
                  <div className={`font-mono text-sm font-semibold ${s.cls}`}>{s.value}</div>
                </div>
              ))}
            </div>

            {/* Wallet details */}
            <div className="bank-card p-4 space-y-3">
              <div className="text-[10px] font-medium tracking-wide uppercase text-muted-foreground mb-2">Wallet Details</div>
              
              {/* Full address with copy */}
              <div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1">Address</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 font-mono text-[11px] break-all select-all rounded-lg px-3 py-2 border border-accent/20 bg-accent/4 text-accent">
                    {chain.userWalletAddress || "—"}
                  </div>
                  <button
                    onClick={() => { if (chain.userWalletAddress) navigator.clipboard.writeText(chain.userWalletAddress); }}
                    className="shrink-0 font-mono text-[9px] font-medium px-3 py-2 rounded-lg border border-accent/30 bg-accent/8 text-accent transition-all active:scale-95"
                  >
                    COPY
                  </button>
                </div>
              </div>

              {/* Contract address with copy */}
              <div>
                <div className="font-mono text-[10px] text-muted-foreground mb-1">Contract</div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 font-mono text-[11px] break-all select-all rounded-lg px-3 py-2 border border-primary/20 bg-primary/4 text-primary/80">
                    {MINING_CONTRACT_ADDRESS}
                  </div>
                  <button
                    onClick={() => navigator.clipboard.writeText(MINING_CONTRACT_ADDRESS)}
                    className="shrink-0 font-mono text-[9px] font-medium px-3 py-2 rounded-lg border border-primary/30 bg-primary/8 text-primary transition-all active:scale-95"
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
                  <span className="font-mono text-[10px] text-accent">{r.value}</span>
                </div>
              ))}

              {chain.userWalletAddress && (
                <a
                  href={`https://basescan.org/address/${chain.userWalletAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center font-mono text-[10px] mt-2 py-1.5 rounded-lg border border-accent/20 text-accent/70 transition-colors hover:text-foreground"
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
                  className={`flex-1 py-2 text-[10px] font-medium tracking-wide rounded-xl border transition-all ${
                    payMode === m
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "show" ? "📲 My QR" : m === "scan" ? "📷 Scan" : "💸 Send"}
                </button>
              ))}
            </div>

            {/* SHOW MY QR */}
            {payMode === "show" && (
              <div className="bank-card-elevated p-6 text-center space-y-4">
                <div className="text-[10px] font-medium tracking-wide uppercase text-muted-foreground">
                  Show this QR to receive
                </div>

                {chain.userWalletAddress && (
                  <div className="flex justify-center">
                    <div className="bg-white p-4 rounded-2xl shadow-md">
                      <QRCodeSVG
                        value={`ethereum:${chain.userWalletAddress}`}
                        size={200}
                        level="H"
                        bgColor="#ffffff"
                        fgColor="#1a1c2a"
                      />
                    </div>
                  </div>
                )}

                <div className="font-mono text-[10px] break-all select-all rounded-lg px-3 py-2 border border-accent/15 bg-accent/4 text-accent">
                  {chain.userWalletAddress || "—"}
                </div>

                <button
                  onClick={() => chain.userWalletAddress && navigator.clipboard.writeText(chain.userWalletAddress)}
                  className="font-mono text-[9px] font-medium px-4 py-2 rounded-xl border border-accent/30 bg-accent/8 text-accent transition-all active:scale-95"
                >
                  📋 Copy Address
                </button>
              </div>
            )}

            {/* SCAN QR */}
            {payMode === "scan" && (
              <div className="bank-card p-5 space-y-4">
                <div className="text-[10px] font-medium tracking-wide uppercase text-center text-muted-foreground">
                  📷 Scan QR Code
                </div>

                <div className="relative rounded-xl overflow-hidden border border-accent/30">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full aspect-square object-cover bg-black"
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-48 border-2 border-accent/50 rounded-2xl" />
                  </div>
                  <canvas ref={canvasRef} className="hidden" />
                </div>

                {scannedAddress && (
                  <div className="space-y-2">
                    <div className="font-mono text-[9px] tracking-wider uppercase text-accent">
                      ✓ Address Detected
                    </div>
                    <div className="font-mono text-[10px] break-all rounded-lg px-3 py-2 border border-accent/20 bg-accent/4 text-accent">
                      {scannedAddress}
                    </div>
                    <button
                      onClick={() => {
                        setSendTo(scannedAddress);
                        setPayMode("confirm");
                        stopCamera();
                      }}
                      className="w-full text-xs font-semibold tracking-wide py-3 rounded-xl bg-primary text-primary-foreground transition-all active:scale-95"
                    >
                      💸 Send to this address
                    </button>
                  </div>
                )}

                <p className="text-[9px] text-muted-foreground text-center leading-relaxed">
                  Point the camera at the recipient's QR code
                </p>
              </div>
            )}

            {/* CONFIRM & SEND */}
            {payMode === "confirm" && (
              <div className="bank-card p-5 space-y-4">
                <div className="text-[10px] font-medium tracking-wide uppercase text-primary">
                  💸 Confirm Payment
                </div>

                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">Recipient (Address or @username)</label>
                  <input
                    type="text"
                    value={sendTo}
                    onChange={e => setSendTo(e.target.value)}
                    placeholder="0x… or @username"
                    className={`w-full bg-input border rounded-xl px-3 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary ${
                      resolveError ? "border-destructive/50" : resolvedAddress && sendTo.includes("@") ? "border-accent/50" : "border-border"
                    }`}
                  />
                  <p className="font-mono text-[8px] text-muted-foreground mt-1 leading-relaxed">
                    ⚠️ Only Web4 Wallet! — OpenOS Identity wallets of real humans are supported
                  </p>
                  {resolvedAddress && (
                    <div className="font-mono text-[9px] mt-1 flex items-center gap-1 text-accent">
                      ✓ Address valid: <span className="select-all">{resolvedAddress.slice(0, 8)}…{resolvedAddress.slice(-6)}</span>
                    </div>
                  )}
                  {resolveError && (
                    <div className="font-mono text-[9px] mt-1 text-destructive">
                      ✗ {resolveError}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">Amount</label>
                  <div className="relative">
                    <input
                      type="number"
                      value={sendAmount}
                      onChange={e => setSendAmount(e.target.value)}
                      placeholder="0.00"
                      step="0.001"
                      className="w-full bg-input border border-border rounded-xl px-3 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 pr-20"
                    />
                    <button
                      onClick={() => setSendAmount(balance)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[9px] font-medium px-2 py-0.5 rounded-md bg-primary/15 text-primary"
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
                  disabled={sending || !resolvedAddress || !sendAmount || !!resolveError}
                  className={`w-full text-xs font-semibold tracking-wide py-3 rounded-xl transition-all ${
                    resolvedAddress && sendAmount && !sending
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground opacity-50"
                  }`}
                >
                  {sending ? "⟳ Sending…" : "💸 Send Now"}
                </button>

                {sendResult && (
                  <div className={`rounded-xl p-3 font-mono text-[10px] border ${
                    sendResult.success
                      ? "bg-accent/8 border-accent/20 text-accent"
                      : "bg-destructive/8 border-destructive/20 text-destructive"
                  }`}>
                    {sendResult.success ? (
                      <span
                        className="cursor-pointer"
                        onClick={() => sendResult.txHash && navigator.clipboard.writeText(sendResult.txHash)}
                        title="Click to copy signature hash"
                      >
                        ✓ Sent! SIG: {sendResult.txHash?.slice(0, 16)}…
                      </span>
                    ) : (
                      `✗ ${sendResult.error}`
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}


      <AppFooter />
      </div>
    </div>
  );
}

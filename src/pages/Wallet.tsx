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
import { registerUsername, resolveUsername, isUsernameLike, hashUsername, isUsernameTakenOnChain, claimUsernameOnChain } from "@/lib/username-registry";
import { QRCodeSVG } from "qrcode.react";


const USERNAME_STORAGE_KEY = "openos-username";
const USERNAME_HASH_STORAGE_KEY = "openos-username-hash";

type WalletTab = "balance" | "pay";
type PayMode = "show" | "scan" | "confirm";

export default function Wallet() {
  const chain = useBlockchainIdentity();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const prefillTo = searchParams.get("to") || "";
  const prefillAmount = searchParams.get("amount") || "";
  const prefillUsername = searchParams.get("username") || "";

  const [tab, setTab] = useState<WalletTab>(prefillTo ? "pay" : "balance");
  const [balance, setBalance] = useState("0.0");
  const [priceUsd, setPriceUsd] = useState(0);
  const [usdValue, setUsdValue] = useState(0);
  const [registered, setRegistered] = useState(false);

  // Pay state
  const [payMode, setPayMode] = useState<PayMode>(prefillTo ? "confirm" : "show");
  const [sendTo, setSendTo] = useState(prefillUsername ? `@${prefillUsername}` : prefillTo);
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

  // Username state
  const [username, setUsername] = useState("");
  const [usernameHash, setUsernameHash] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [usernameError, setUsernameError] = useState("");
  const [settingUsername, setSettingUsername] = useState(false);
  const isUsernameLocked = !!username;

  // Load stored username on mount & register in registry
  useEffect(() => {
    const stored = localStorage.getItem(USERNAME_STORAGE_KEY);
    const storedHash = localStorage.getItem(USERNAME_HASH_STORAGE_KEY);
    if (stored && storedHash) {
      setUsername(stored);
      setUsernameHash(storedHash);
      // Ensure registered in registry
      if (chain.userWalletAddress) {
        registerUsername(stored, chain.userWalletAddress, chain.displayId || "");
      }
    }
  }, [chain.userWalletAddress, chain.displayId]);

  const handleSetUsername = useCallback(async () => {
    const trimmed = usernameInput.trim();
    if (!trimmed) { setUsernameError("Username must not be empty."); return; }
    if (trimmed.length < 3) { setUsernameError("Minimum 3 characters."); return; }
    if (trimmed.length > 24) { setUsernameError("Maximum 24 characters."); return; }
    if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) { setUsernameError("Only letters, numbers, _ . - allowed."); return; }

    setSettingUsername(true);
    setUsernameError("");

    try {
      // Check on-chain uniqueness
      const taken = await isUsernameTakenOnChain(trimmed);
      if (taken) {
        setUsernameError(`@${trimmed} is already taken. Choose a different username.`);
        setSettingUsername(false);
        return;
      }

      // Claim on-chain (immutable, permanent)
      const claimResult = await claimUsernameOnChain(trimmed, chain.userWalletAddress);
      if (!claimResult.success) {
        setUsernameError(claimResult.error || "On-chain claim failed. Try again.");
        setSettingUsername(false);
        return;
      }

      // Store locally after successful on-chain claim
      const hash = await hashUsername(trimmed);
      localStorage.setItem(USERNAME_STORAGE_KEY, trimmed);
      localStorage.setItem(USERNAME_HASH_STORAGE_KEY, hash);
      registerUsername(trimmed, chain.userWalletAddress, chain.displayId || "");
      setUsername(trimmed);
      setUsernameHash(hash);
    } catch (err: any) {
      setUsernameError(err.message || "Username claim failed.");
    } finally {
      setSettingUsername(false);
    }
  }, [usernameInput, chain.userWalletAddress, chain.displayId]);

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
  // Resolve username → address when sendTo changes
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
      return;
    }
    if (isUsernameLike(trimmed)) {
      const clean = trimmed.replace(/^@/, "");
      const addr = resolveUsername(clean);
      if (addr) {
        setResolvedAddress(addr);
        setResolveError("");
      } else {
        setResolvedAddress("");
        setResolveError(`@${clean} not found — username unknown`);
      }
    } else {
      setResolvedAddress("");
      setResolveError("");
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
      const newBal = await getOnChainBalance(chain.userWalletAddress);
      setBalance(newBal);
      setSendTo("");
      setSendAmount("");
      setResolvedAddress("");
    }
  }, [chain.userWalletAddress, resolvedAddress, sendAmount, sending]);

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
            <ThemeToggle />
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

            {/* Username Section */}
            <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: "hsl(var(--bloom-pink) / 0.2)" }}>
              <div className="font-mono text-[9px] tracking-[3px] uppercase text-muted-foreground mb-2">
                USERNAME {isUsernameLocked && <span style={{ color: "hsl(var(--bloom-cyan))" }}>· PERMANENT 🔒</span>}
              </div>

              {isUsernameLocked ? (
                <>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-lg" style={{
                      background: "linear-gradient(135deg, hsl(var(--bloom-pink) / 0.15), hsl(var(--bloom-cyan) / 0.15))",
                      color: "hsl(var(--bloom-cyan))",
                      border: "1.5px solid hsl(var(--bloom-cyan) / 0.3)",
                    }}>
                      {username[0]?.toUpperCase()}
                    </div>
                    <div>
                      <div className="font-mono text-sm font-bold" style={{ color: "hsl(var(--foreground))" }}>
                        @{username}
                      </div>
                      <div className="font-mono text-[9px] text-muted-foreground">
                        Permanent · On-chain claimed
                      </div>
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] text-muted-foreground mb-1">Username Hash (SHA-256)</div>
                    <div className="font-mono text-[10px] break-all select-all rounded-lg px-3 py-2 border" style={{
                      borderColor: "hsl(var(--bloom-pink) / 0.15)",
                      background: "hsl(var(--bloom-pink) / 0.04)",
                      color: "hsl(var(--bloom-pink) / 0.7)",
                    }}>
                      {usernameHash}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">
                    ⚠️ Choose your username carefully — it is hashed and claimed <span className="font-bold" style={{ color: "hsl(var(--destructive))" }}>permanently on-chain</span>. Each username can only exist once. No changes possible.
                  </p>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted-foreground">@</span>
                      <input
                        value={usernameInput}
                        onChange={(e) => { setUsernameInput(e.target.value); setUsernameError(""); }}
                        maxLength={24}
                        placeholder="your_username"
                        className="w-full pl-7 pr-3 py-2.5 rounded-xl font-mono text-sm border focus:outline-none transition-colors"
                        style={{
                          background: "hsl(var(--input))",
                          borderColor: usernameError ? "hsl(var(--destructive) / 0.5)" : "hsl(var(--border))",
                          color: "hsl(var(--foreground))",
                        }}
                      />
                    </div>
                    <button
                      onClick={handleSetUsername}
                      disabled={settingUsername || !usernameInput.trim()}
                      className="shrink-0 font-mono text-[9px] font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95 disabled:opacity-40"
                      style={{
                        background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-pink) / 0.7))",
                        color: "hsl(var(--bloom-dark))",
                      }}
                    >
                      {settingUsername ? "⟳ CLAIMING…" : "CLAIM PERMANENTLY"}
                    </button>
                  </div>
                  {usernameError && (
                    <p className="font-mono text-[10px]" style={{ color: "hsl(var(--destructive))" }}>{usernameError}</p>
                  )}
                </>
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
                  {m === "show" ? "📲 My QR" : m === "scan" ? "📷 Scan" : "💸 Send"}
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
                  SHOW THIS QR TO RECEIVE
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
                  📋 COPY ADDRESS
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
                  📷 SCAN QR CODE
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
                      ✓ ADDRESS DETECTED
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
                      💸 SEND TO THIS ADDRESS
                    </button>
                  </div>
                )}

                <p className="font-mono text-[9px] text-muted-foreground text-center leading-relaxed">
                  Point the camera at the recipient's QR code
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
                  💸 CONFIRM PAYMENT
                </div>

                <div>
                  <label className="font-mono text-[10px] text-muted-foreground mb-1 block">Recipient (Address or @username)</label>
                  <input
                    type="text"
                    value={sendTo}
                    onChange={e => setSendTo(e.target.value)}
                    placeholder="0x… or @username"
                    className="w-full bg-background border rounded-lg px-3 py-2.5 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                    style={{ borderColor: resolveError ? "hsl(var(--destructive) / 0.5)" : resolvedAddress && sendTo.includes("@") ? "hsl(var(--bloom-cyan) / 0.5)" : "hsl(var(--border))" }}
                  />
                  {resolvedAddress && isUsernameLike(sendTo) && (
                    <div className="font-mono text-[9px] mt-1 flex items-center gap-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      ✓ Resolved: <span className="select-all">{resolvedAddress.slice(0, 8)}…{resolvedAddress.slice(-6)}</span>
                    </div>
                  )}
                  {resolveError && (
                    <div className="font-mono text-[9px] mt-1" style={{ color: "hsl(var(--destructive))" }}>
                      ✗ {resolveError}
                    </div>
                  )}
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
                  disabled={sending || !resolvedAddress || !sendAmount || !!resolveError}
                  className="w-full font-mono text-xs font-bold tracking-wider py-3 rounded-lg transition-all"
                  style={{
                    background: resolvedAddress && sendAmount && !sending
                      ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))"
                      : "hsl(var(--muted))",
                    color: resolvedAddress && sendAmount ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
                    opacity: resolvedAddress && sendAmount && !sending ? 1 : 0.5,
                  }}
                >
                  {sending ? "⟳ SENDING…" : "💸 SEND NOW"}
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
                        ✓ Successfully sent!{" "}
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
            )}
          </div>
        )}


      <AppFooter />
      </div>
    </div>
  );
}

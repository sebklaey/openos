import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useFarcaster } from "@/hooks/useFarcaster";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import ChladniVisualizer from "@/components/ChladniVisualizer";
import HeartBloom from "@/components/HeartBloom";
import GenesisButton from "@/components/GenesisButton";
import SignalGrid from "@/components/SignalGrid";
import PostCard from "@/components/PostCard";
import CrystallizationStatus from "@/components/CrystallizationStatus";
import SessionMining from "@/components/SessionMining";
import VerificationChallenge from "@/components/VerificationChallenge";
import Onboarding, { useOnboarding } from "@/components/Onboarding";
import ThemeToggle from "@/components/ThemeToggle";
import { STABILITY_SNAPSHOTS } from "@/lib/identity";
import { getRegistryAddress } from "@/lib/blockchain";
import { publishPost, fetchPosts, addOptimisticPost, type OnChainPost, SOCIAL_CONTRACT } from "@/lib/social-contract";

export default function Index() {
  const {
    proof, modes, field, getClassColor,
    phase, requirements, stableCount, ednaInstance,
  } = useEdna();

  const chain = useBlockchainIdentity();
  const navigate = useNavigate();
  const { isReady: farcasterReady } = useFarcaster();
  const { showOnboarding, completeOnboarding } = useOnboarding();
  const confidence = proof?.confidence ?? 0;
  const [verificationPassed, setVerificationPassed] = useState(false);
  const [linkMode, setLinkMode] = useState(false);
  const [linkHumanId, setLinkHumanId] = useState("");
  const [linkVerified, setLinkVerified] = useState(false);
  const [tab, setTab] = useState<"feed" | "identity">("feed");
  const [compose, setCompose] = useState("");
  const [posts, setPosts] = useState<OnChainPost[]>([]);
  const [isPosting, setIsPosting] = useState(false);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [postError, setPostError] = useState<string | null>(null);

  // ── Merge chain posts with local optimistic posts ──
  const mergePosts = useCallback((chainPosts: OnChainPost[]) => {
    setPosts(prev => {
      // Keep optimistic posts (blockNumber === 0) that aren't yet on-chain
      const chainIds = new Set(chainPosts.map(p => p.id));
      const pendingOptimistic = prev.filter(p => p.blockNumber === 0 && !chainIds.has(p.id));
      const merged = [...pendingOptimistic, ...chainPosts];
      merged.sort((a, b) => b.timestamp - a.timestamp);
      return merged;
    });
  }, []);

  // ── Load posts from chain ──
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const onChainPosts = await fetchPosts();
        if (!cancelled) {
          mergePosts(onChainPosts);
          setLoadingFeed(false);
        }
      } catch {
        if (!cancelled) setLoadingFeed(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Real-time polling every 5s ──
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const onChainPosts = await fetchPosts();
        mergePosts(onChainPosts);
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [mergePosts]);

  // ── Publish post on-chain ──
  const handlePost = useCallback(async () => {
    if (!compose.trim() || !isRecognized || isPosting || !currentUsername) return;
    setIsPosting(true);
    setPostError(null);

    try {
      const result = await publishPost(
        chain.displayId,
        chain.userWalletAddress,
        compose.trim(),
        confidence
      );

      if (result.success) {
        // Optimistic: show post instantly in feed
        const optimisticPost: OnChainPost = {
          id: result.txHash || `pending-${Date.now()}`,
          author: chain.displayId,
          authorAddress: chain.userWalletAddress,
          handle: `@${chain.displayId.slice(2, 8).toLowerCase()}`,
          content: compose.trim(),
          timestamp: Math.floor(Date.now() / 1000),
          humanScore: confidence,
          txHash: result.txHash || "",
          blockNumber: 0,
          contentHash: "",
        };
        addOptimisticPost(optimisticPost);
        setPosts(prev => [optimisticPost, ...prev]);
        setCompose("");
        // Also refresh from chain after propagation
        setTimeout(async () => {
          const updated = await fetchPosts();
          mergePosts(updated);
        }, 3000);
      } else {
        setPostError(result.error || "Post failed");
      }
    } catch (err: any) {
      setPostError(err.message || "Post failed");
    } finally {
      setIsPosting(false);
    }
  }, [compose, chain.phase, isPosting, chain.displayId, chain.userWalletAddress, confidence]);

  const isRecognized = chain.phase === "recognized";
  const isGenesisPending = chain.phase === "genesis-pending" || chain.phase === "genesis-verified" || chain.phase === "anchoring";
  const isVerificationRequired = chain.phase === "verification-required";

  const currentUsername = localStorage.getItem("openos-username") || "";

  // Store displayId for PostCard matching
  useEffect(() => {
    if (chain.displayId) localStorage.setItem("openos-display-id", chain.displayId);
  }, [chain.displayId]);

  return (
    <div className="min-h-screen bg-background">
      {showOnboarding && <Onboarding onComplete={completeOnboarding} />}
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border glass">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div>
            <div className="font-mono text-[8px] tracking-[5px] text-muted-foreground mb-0.5">OPENOS v0.1</div>
            <div className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-pink))" }}>
              Human Identity Protocol
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <button
              onClick={() => navigate("/enterprise")}
              className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-xl border transition-colors hover:opacity-80"
              style={{
                background: "hsl(var(--bloom-pink) / 0.08)",
                borderColor: "hsl(var(--bloom-pink) / 0.2)",
                color: "hsl(var(--bloom-pink))",
              }}
            >
              🏢 Enterprise
            </button>
            {isRecognized && (
              <button
                onClick={() => navigate("/wallet")}
                className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-xl border transition-colors hover:opacity-80"
                style={{
                  background: "hsl(var(--bloom-gold) / 0.08)",
                  borderColor: "hsl(var(--bloom-gold) / 0.2)",
                  color: "hsl(var(--bloom-gold))",
                }}
              >
                💰 Wallet
              </button>
            )}
            {isRecognized && (
              <button
                onClick={() => navigate("/chain")}
                className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-xl border transition-colors hover:opacity-80"
                style={{
                  background: "hsl(var(--bloom-cyan) / 0.08)",
                  borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                  color: "hsl(var(--bloom-cyan))",
                }}
              >
                ⛓️ Chain
              </button>
            )}
            {isRecognized && (
              <div
                className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-xl border"
                style={{
                  background: "hsl(var(--bloom-cyan) / 0.08)",
                  borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                  color: "hsl(var(--bloom-cyan))",
                }}
              >
                {chain.displayId}
              </div>
            )}
            <ChainStatusBadge phase={chain.phase} />
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-xl flex">
          {(["feed", "identity"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-xs font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(var(--bloom-pink))" : "transparent",
              }}
            >
              {t === "feed" ? "Feed" : "E-Identity"}
            </button>
          ))}
        </div>
      </header>

      {/* Phase progress bar */}
      <div className="mx-auto max-w-xl px-4">
        <div className="h-0.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: phase === "collecting" ? "15%" : phase === "forming" ? "35%" : phase === "stabilizing" ? `${35 + Math.min(65, stableCount / STABILITY_SNAPSHOTS * 65)}%` : "100%",
              background: `linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))`,
              boxShadow: `0 0 12px hsl(var(--bloom-pink) / 0.4)`,
            }}
          />
        </div>
      </div>

      <div className="mx-auto max-w-xl px-4 py-3 pb-24">

        {/* Blockchain Identity Banner */}
        {isRecognized && (
          <div
            className="mb-4 rounded-2xl overflow-hidden animate-in slide-in-from-top-4 fade-in duration-700"
            style={{
              background: "linear-gradient(135deg, hsl(var(--bloom-cyan) / 0.08), hsl(var(--bloom-pink) / 0.04))",
              border: "1px solid hsl(var(--bloom-cyan) / 0.15)",
            }}
          >
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-1.5 w-1.5 rounded-full" style={{
                  backgroundColor: "hsl(var(--bloom-cyan))",
                  boxShadow: "0 0 8px hsl(var(--bloom-cyan) / 0.5)",
                }} />
                <span className="font-mono text-[9px] tracking-[4px] uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  {chain.txHash ? "IDENTITY ANCHORED ON-CHAIN" : "IDENTITY RECOGNIZED"}
                </span>
                <span className="font-mono text-[8px] px-1.5 py-0.5 rounded border" style={{
                  borderColor: "hsl(var(--bloom-pink) / 0.2)",
                  background: "hsl(var(--bloom-pink) / 0.1)",
                  color: "hsl(var(--bloom-pink))",
                }}>
                  BASE
                </span>
              </div>

              <p className="text-sm text-muted-foreground mb-1.5">Identified as:</p>
              <div className="font-display text-3xl font-extrabold tracking-wider mb-2" style={{
                color: "hsl(var(--bloom-cyan))",
                textShadow: "0 0 40px hsl(var(--bloom-cyan) / 0.3)",
              }}>
                HUMAN
              </div>
              {currentUsername ? (
                <>
                  <p className="text-base font-semibold italic mb-1" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    I know you <span style={{ color: "hsl(var(--bloom-pink))" }}>@{currentUsername}</span>
                  </p>
                  <p className="text-sm italic mb-1.5" style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}>
                    Welcome back. It's awesome you are here. <span className="font-semibold" style={{ color: "hsl(var(--bloom-pink))" }}>HL</span> — Have Love. 💖
                  </p>
                </>
              ) : (
                <p className="text-base font-semibold italic mb-1.5" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  I know you.
                </p>
              )}
              <p className="font-mono text-[11px] text-muted-foreground">
                Global Identity: {chain.displayId} · On-Chain Verified
              </p>

              {chain.txHash && (
                <div className="mt-2 pt-2" style={{ borderTop: "1px solid hsl(var(--bloom-cyan) / 0.1)" }}>
                  <a
                    href={`https://basescan.org/tx/${chain.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[9px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    TX: {chain.txHash.slice(0, 16)}… ↗
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {/* FEED TAB */}
        {tab === "feed" && (
          <div>
            {phase !== "crystallized" && (
              <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />
            )}

            {/* Compose */}
            {isRecognized && !currentUsername ? (
              <div className="rounded-xl border p-4 mb-3 text-center space-y-2" style={{
                borderColor: "hsl(var(--bloom-pink) / 0.3)",
                background: "hsl(var(--bloom-pink) / 0.05)",
              }}>
                <div className="font-mono text-[9px] tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  USERNAME REQUIRED
                </div>
                <p className="font-mono text-xs text-muted-foreground">
                  Set a username in your <span style={{ color: "hsl(var(--bloom-cyan))" }}>Wallet</span> to post in the feed.
                </p>
                <button
                  onClick={() => navigate("/wallet")}
                  className="font-mono text-[10px] font-bold px-4 py-2 rounded-lg transition-all active:scale-95"
                  style={{
                    background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                    color: "hsl(var(--bloom-dark))",
                  }}
                >
                  → Set Username
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card/50 p-4 mb-3">
                <textarea
                  value={compose}
                  onChange={e => setCompose(e.target.value)}
                  placeholder={isRecognized ? `Post as @${currentUsername}…` : "Interact naturally — your behavioral DNA is forming…"}
                  rows={3}
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none leading-relaxed"
                />
                {postError && (
                  <div className="text-xs font-mono mb-2" style={{ color: "hsl(var(--destructive))" }}>
                    ⚠ {postError}
                  </div>
                )}
                <div className="flex items-center justify-between mt-2">
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {compose.length}/280 · On-chain via {SOCIAL_CONTRACT.slice(0, 8)}…
                  </span>
                  <button
                    onClick={handlePost}
                    disabled={!isRecognized || isPosting || !compose.trim() || compose.length > 280}
                    className="font-mono text-xs font-semibold rounded-lg px-5 py-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      background: isRecognized && compose.trim()
                        ? "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))"
                        : "hsl(var(--muted))",
                      color: isRecognized && compose.trim() ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
                    }}
                  >
                    {isPosting ? "Posting…" : `Post ✦ @${currentUsername}`}
                  </button>
                </div>
              </div>
            )}

            {/* Mini Chladni + Chain status */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card/30 p-3 mb-3">
              <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={56} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold" style={{ color: "hsl(var(--bloom-pink) / 0.8)" }}>E-DNA Pattern</span>
                  <span className="font-mono text-[10px] font-semibold tracking-wider" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {chain.phase === "recognized" ? "ON-CHAIN ✦" : chain.phase.toUpperCase()}
                  </span>
                </div>
                {proof?.hash && (
                  <div className="font-mono text-[11px] tracking-wider mt-0.5" style={{ color: "hsl(var(--bloom-pink))", opacity: 0.8 }}>
                    {proof.hash}
                  </div>
                )}
                <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                  {isRecognized ? `✦ Human ${chain.displayId} — I know you`
                    : "Pattern evolving — interact naturally"}
                </div>
              </div>
            </div>

            {/* Session Mining */}
            {isRecognized && (
              <div className="mb-3">
                <SessionMining
                  tokens={chain.sessionTokens}
                  isInteracting={chain.isInteracting}
                  sessionActive={chain.sessionActive}
                  interactionScore={chain.interactionScore}
                  onChainBalance={chain.onChainBalance}
                  satoshiMonth={chain.satoshiMonth}
                  userWalletAddress={chain.userWalletAddress}
                  isCrystallizing={chain.isCrystallizing}
                  lastCrystallizeTx={chain.lastCrystallizeTx}
                  onCrystallize={chain.crystallize}
                  error={chain.error}
                />
              </div>
            )}

            {/* On-Chain Feed */}
            {loadingFeed ? (
              <div className="text-center py-12">
                <div className="font-mono text-xs text-muted-foreground animate-pulse">
                  Loading on-chain feed from Base…
                </div>
              </div>
            ) : posts.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-border rounded-xl">
                <div className="text-2xl mb-2">✦</div>
                <div className="font-mono text-xs text-muted-foreground">
                  No posts yet. Be the first human to post on-chain.
                </div>
                <div className="font-mono text-[9px] text-muted-foreground mt-1">
                  Contract: {SOCIAL_CONTRACT}
                </div>
              </div>
            ) : (
              posts.map(post => (
                <PostCard key={post.id} post={post} getClassColor={getClassColor} currentUsername={currentUsername} />
              ))
            )}

            <div className="text-center py-8 text-muted-foreground font-mono text-[11px] leading-loose border-t border-border mt-3">
              <p>Every post is stored permanently on Base blockchain.</p>
              <p>No servers. No databases. Pure on-chain text storage.</p>
              <p>Contract: {SOCIAL_CONTRACT.slice(0, 10)}…{SOCIAL_CONTRACT.slice(-6)}</p>
            </div>
          </div>
        )}

        {/* IDENTITY TAB */}
        {tab === "identity" && (
          <div className="flex flex-col items-center pt-3">
            <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />

            {/* Heart-Bloom Visualizer */}
            <div className="relative my-4">
              <div
                className="rounded-xl overflow-hidden relative"
                style={{
                  border: `1px solid hsl(var(--bloom-pink) / ${isRecognized ? "0.3" : "0.1"})`,
                  boxShadow: isRecognized ? `0 0 30px hsl(var(--bloom-pink) / 0.15)` : "none",
                  transition: "all 1s",
                }}
              >
                <HeartBloom
                  isRecognized={isRecognized}
                  isInteracting={chain.isInteracting}
                  identityHash={chain.identityHash}
                  size={300}
                />
                {!isRecognized && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div className="w-full h-[40%]" style={{
                      background: "linear-gradient(transparent, hsl(var(--bloom-pink) / 0.08), transparent)",
                      animation: "scanline 3s linear infinite",
                    }} />
                  </div>
                )}
              </div>

              {/* Display ID overlay */}
              {isRecognized && (
                <div className="absolute bottom-2.5 left-0 right-0 text-center">
                  <span className="glass px-3 py-1 rounded-lg font-mono text-[11px] tracking-widest" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    {chain.displayId}
                  </span>
                </div>
              )}

              {/* Corner brackets */}
              {[
                { left: 0, top: 0, bT: true, bL: true },
                { right: 0, top: 0, bT: true, bR: true },
                { left: 0, bottom: 0, bB: true, bL: true },
                { right: 0, bottom: 0, bB: true, bR: true },
              ].map((c, i) => (
                <div key={i} className="absolute w-3.5 h-3.5" style={{
                  left: c.left, right: c.right, top: c.top, bottom: c.bottom,
                  borderTop: c.bT ? "2px solid hsl(var(--bloom-pink) / 0.3)" : "none",
                  borderBottom: c.bB ? "2px solid hsl(var(--bloom-pink) / 0.3)" : "none",
                  borderLeft: c.bL ? "2px solid hsl(var(--bloom-pink) / 0.3)" : "none",
                  borderRight: c.bR ? "2px solid hsl(var(--bloom-pink) / 0.3)" : "none",
                }} />
              ))}
            </div>

            {/* Returning user: must re-verify identity */}
            {isVerificationRequired ? (
              <div className="my-4">
                <VerificationChallenge
                  ednaInstance={ednaInstance}
                  onVerified={() => chain.confirmVerification()}
                  isRegisteredDevice={true}
                  displayId={chain.displayId}
                />
              </div>
            ) : chain.phase === "unrecognized" || isGenesisPending ? (
              <div className="my-4">
                {!linkMode && !verificationPassed && !isGenesisPending && (
                  <>
                    <VerificationChallenge
                      ednaInstance={ednaInstance}
                      onVerified={() => setVerificationPassed(true)}
                    />
                    {/* Link existing device option */}
                    <div className="mt-3 text-center">
                      <button
                        onClick={() => setLinkMode(true)}
                        className="font-mono text-[10px] underline transition-colors"
                        style={{ color: "hsl(var(--bloom-cyan) / 0.7)" }}
                      >
                        Bereits eine Identität? Neues Gerät verknüpfen →
                      </button>
                    </div>
                  </>
                )}

                {/* Link device flow */}
                {linkMode && !linkVerified && (
                  <div className="rounded-2xl border p-5 mb-4" style={{
                    background: "hsl(var(--bloom-dark) / 0.95)",
                    borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                  }}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-2 w-2 rounded-full" style={{ backgroundColor: "hsl(var(--bloom-cyan))" }} />
                      <span className="font-mono text-[10px] font-bold tracking-[3px] uppercase" style={{ color: "hsl(var(--bloom-cyan))" }}>
                        GERÄT VERKNÜPFEN
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-muted-foreground mb-3 leading-relaxed">
                      Gib deine Human-ID von deinem anderen Gerät ein (z.B. <span style={{ color: "hsl(var(--bloom-cyan))" }}>0xABCD1234</span>). Du findest sie im Header oder unter E-Identity.
                    </p>
                    <input
                      type="text"
                      value={linkHumanId}
                      onChange={e => setLinkHumanId(e.target.value)}
                      placeholder="0x… (Human-ID eingeben)"
                      className="w-full bg-card/30 border border-border rounded-xl text-sm font-mono px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none mb-3"
                      style={{ borderColor: "hsl(var(--bloom-cyan) / 0.2)" }}
                    />
                    {chain.error && (
                      <div className="font-mono text-[10px] mb-2" style={{ color: "hsl(var(--destructive))" }}>
                        ⚠ {chain.error}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={() => { setLinkMode(false); setLinkHumanId(""); }}
                        className="flex-1 py-2.5 rounded-xl font-mono text-xs tracking-wider border transition-all"
                        style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
                      >
                        ← Zurück
                      </button>
                      <button
                        onClick={() => {
                          if (linkHumanId.trim()) setLinkVerified(true);
                        }}
                        disabled={!linkHumanId.trim()}
                        className="flex-1 py-2.5 rounded-xl font-mono text-xs font-semibold tracking-wider transition-all disabled:opacity-40"
                        style={{
                          background: linkHumanId.trim()
                            ? "linear-gradient(135deg, hsl(var(--bloom-cyan)), hsl(var(--bloom-cyan) / 0.7))"
                            : "hsl(var(--muted))",
                          color: linkHumanId.trim() ? "hsl(var(--bloom-dark))" : "hsl(var(--muted-foreground))",
                        }}
                      >
                        Weiter → Verifikation
                      </button>
                    </div>
                  </div>
                )}

                {/* Link device: 7-round verification then link on-chain */}
                {linkMode && linkVerified && (
                  <div className="mb-4">
                    <div className="font-mono text-[10px] text-center mb-2" style={{ color: "hsl(var(--bloom-cyan))" }}>
                      Verknüpfe mit Identität: <span className="font-bold">{linkHumanId.trim().slice(0, 10)}…</span>
                    </div>
                    <VerificationChallenge
                      ednaInstance={ednaInstance}
                      onVerified={async () => {
                        // Pad humanId to full bytes32 if it's a short display ID
                        let fullHumanId = linkHumanId.trim();
                        if (fullHumanId.length < 66) {
                          // User entered short ID — we can't link without the full hash
                          // Try with the raw input as-is (must be full 0x… 66-char hash)
                        }
                        await chain.linkNewDevice(fullHumanId);
                        setLinkMode(false);
                        setLinkHumanId("");
                        setLinkVerified(false);
                      }}
                    />
                  </div>
                )}

                {(verificationPassed || isGenesisPending) && (
                  <GenesisButton
                    onGenesis={chain.startGenesis}
                    phase={chain.phase}
                    error={chain.error}
                  />
                )}
              </div>
            ) : isRecognized ? (
              <div className="flex flex-col items-center gap-1 px-7 py-3 rounded-2xl mb-4 border"
                style={{
                  background: "hsl(var(--bloom-cyan) / 0.08)",
                  borderColor: "hsl(var(--bloom-cyan) / 0.2)",
                  animation: "glow-pulse 3s ease-in-out infinite",
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xl">✦</span>
                  <span className="font-display text-sm font-bold tracking-wider" style={{ color: "hsl(var(--bloom-cyan))" }}>
                    IDENTIFIED AS HUMAN
                  </span>
                </div>
                <span className="font-mono text-xs font-semibold italic" style={{ color: "hsl(var(--bloom-cyan))" }}>
                  I know you.
                </span>
                <span className="font-mono text-[10px] text-muted-foreground mt-1">
                  {chain.displayId} · Base Chain
                </span>
              </div>
            ) : (
              <div className="font-mono text-xs text-muted-foreground text-center my-4">
                {chain.phase === "initializing" ? "Extracting Hardware DNA…" : 
                 chain.phase === "scanning" ? "Querying Blockchain…" :
                 chain.phase === "error" && chain.error !== "SYSTEM_WALLET_NEEDS_GAS" ? `Error: ${chain.error}` : 
                 chain.phase === "error" ? null : "Processing…"}
              </div>
            )}

            {/* Chladni Pattern (smaller) */}
            <div className="relative my-2">
              <div className="rounded-xl overflow-hidden" style={{
                border: "1px solid hsl(var(--bloom-pink) / 0.1)",
              }}>
                <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={200} />
              </div>
              <div className="absolute bottom-1.5 left-0 right-0 text-center">
                <span className="glass px-2 py-0.5 rounded font-mono text-[9px] tracking-widest" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  BEHAVIORAL DNA
                </span>
              </div>
            </div>

            {/* Stats */}
            <div className="flex justify-center gap-6 mb-5 mt-3">
              {[
                { label: "Events", value: proof?.events ?? 0, color: "hsl(var(--muted-foreground))" },
                { label: "Signals", value: proof?.signalCount ?? 0, color: "hsl(var(--bloom-pink))" },
                { label: "Stability", value: `${Math.min(stableCount, STABILITY_SNAPSHOTS)}/${STABILITY_SNAPSHOTS}`, color: stableCount >= STABILITY_SNAPSHOTS ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink) / 0.7)" },
                { label: "Time", value: `${Math.floor(proof?.elapsed ?? 0)}s`, color: "hsl(var(--muted-foreground))" },
              ].map((s, i) => (
                <div key={i} className="text-center">
                  <div className="font-mono text-lg font-bold" style={{ color: s.color }}>{s.value}</div>
                  <div className="font-mono text-[9px] tracking-wider uppercase text-muted-foreground mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Session Mining */}
            {isRecognized && (
              <div className="w-full mb-4">
                <SessionMining
                  tokens={chain.sessionTokens}
                  isInteracting={chain.isInteracting}
                  sessionActive={chain.sessionActive}
                  interactionScore={chain.interactionScore}
                  onChainBalance={chain.onChainBalance}
                  satoshiMonth={chain.satoshiMonth}
                  userWalletAddress={chain.userWalletAddress}
                  isCrystallizing={chain.isCrystallizing}
                  lastCrystallizeTx={chain.lastCrystallizeTx}
                  onCrystallize={chain.crystallize}
                  error={chain.error}
                />
              </div>
            )}

            {/* Signal analysis */}
            <div className="w-full rounded-xl border border-border bg-card/50 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-semibold tracking-wider uppercase" style={{ color: "hsl(var(--bloom-pink) / 0.7)" }}>
                  Live Signal Analysis
                </span>
                <span className="font-mono text-[9px] text-muted-foreground">● CORE · ○ device</span>
              </div>
              <SignalGrid signals={proof?.signals ?? {}} getClassColor={getClassColor} />
            </div>

            {/* Contract info */}
            <div className="w-full mt-4 rounded-xl border border-border bg-card/30 p-3">
              <div className="font-mono text-[9px] tracking-wider text-muted-foreground space-y-1">
                <div className="flex justify-between">
                  <span>REGISTRY</span>
                  <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>{getRegistryAddress().slice(0, 10)}…{getRegistryAddress().slice(-6)}</span>
                </div>
                <div className="flex justify-between">
                  <span>MINING</span>
                  <span style={{ color: "hsl(var(--bloom-pink) / 0.6)" }}>0x71C417…2AEeE</span>
                </div>
                <div className="flex justify-between">
                  <span>NETWORK</span>
                  <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>Base Mainnet</span>
                </div>
                <div className="flex justify-between">
                  <span>DEVICE HASH</span>
                  <span style={{ color: "hsl(var(--bloom-pink) / 0.6)" }}>{chain.deviceHash ? chain.deviceHash.slice(0, 10) + "…" : "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span>WALLET</span>
                  <span style={{ color: "hsl(var(--bloom-cyan) / 0.6)" }}>{chain.userWalletAddress ? chain.userWalletAddress.slice(0, 10) + "…" : "—"}</span>
                </div>
              </div>
            </div>

            <input
              type="text"
              placeholder="Type to shape your pattern…"
              className="w-full max-w-[360px] mt-4 bg-card/30 border border-border rounded-xl text-sm px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/30"
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 glass border-t border-border py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground">
        OpenOS v0.1 · Human Identity Protocol · Base Chain · @sebklaey
      </div>
    </div>
  );
}

/** Chain status badge component */
function ChainStatusBadge({ phase }: { phase: string }) {
  const colors: Record<string, { bg: string; border: string; text: string; label: string }> = {
    initializing: { bg: "hsl(var(--muted))", border: "hsl(var(--border))", text: "hsl(var(--muted-foreground))", label: "INIT" },
    scanning: { bg: "hsl(var(--bloom-cyan) / 0.08)", border: "hsl(var(--bloom-cyan) / 0.2)", text: "hsl(var(--bloom-cyan))", label: "SCANNING" },
    unrecognized: { bg: "hsl(var(--bloom-pink) / 0.08)", border: "hsl(var(--bloom-pink) / 0.2)", text: "hsl(var(--bloom-pink))", label: "NEW DEVICE" },
    "verification-required": { bg: "hsl(var(--bloom-pink) / 0.1)", border: "hsl(var(--bloom-pink) / 0.3)", text: "hsl(var(--bloom-pink))", label: "VERIFY ◉" },
    "genesis-pending": { bg: "hsl(var(--bloom-pink) / 0.1)", border: "hsl(var(--bloom-pink) / 0.3)", text: "hsl(var(--bloom-pink))", label: "GENESIS…" },
    "genesis-verified": { bg: "hsl(var(--bloom-cyan) / 0.1)", border: "hsl(var(--bloom-cyan) / 0.3)", text: "hsl(var(--bloom-cyan))", label: "VERIFIED ✦" },
    anchoring: { bg: "hsl(var(--bloom-cyan) / 0.1)", border: "hsl(var(--bloom-cyan) / 0.3)", text: "hsl(var(--bloom-cyan))", label: "ANCHORING…" },
    recognized: { bg: "hsl(var(--bloom-cyan) / 0.08)", border: "hsl(var(--bloom-cyan) / 0.2)", text: "hsl(var(--bloom-cyan))", label: "✦ HUMAN" },
    error: { bg: "hsl(var(--destructive) / 0.08)", border: "hsl(var(--destructive) / 0.2)", text: "hsl(var(--destructive))", label: "ERROR" },
  };

  const c = colors[phase] || colors.initializing;

  return (
    <div
      className="font-mono text-[10px] font-semibold tracking-wider px-3 py-1.5 rounded-full border flex items-center gap-1.5"
      style={{ background: c.bg, borderColor: c.border, color: c.text }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{
        backgroundColor: c.text,
        animation: phase === "recognized" ? "pulse 2s ease-in-out infinite" : phase === "scanning" ? "pulse 1s ease infinite" : "none",
      }} />
      {c.label}
    </div>
  );
}

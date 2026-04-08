import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useFarcaster } from "@/hooks/useFarcaster";
import { useEdna } from "@/hooks/useEdna";
import { useBlockchainIdentity } from "@/hooks/useBlockchainIdentity";
import { useActivityLogger } from "@/hooks/useActivityLogger";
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
import AppFooter from "@/components/AppFooter";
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
  const { log } = useActivityLogger(chain.userWalletAddress);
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
        log("post_create", { txHash: result.txHash, contentLength: compose.trim().length });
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
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div>
            <div className="text-[11px] font-medium tracking-wide text-muted-foreground mb-0.5">OpenOS</div>
            <div className="text-sm font-semibold tracking-wide text-foreground">
              Human Identity Protocol
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              onClick={() => navigate("/enterprise")}
              className="text-[10px] font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95"
            >
              Enterprise
            </button>
            <button
              onClick={() => navigate("/docs")}
              className="text-[10px] font-medium px-2.5 py-1.5 rounded-xl border border-border/60 transition-all hover:bg-secondary/50 active:scale-95"
            >
              Docs
            </button>
            {isRecognized && (
              <button
                onClick={() => navigate("/wallet")}
                className="text-[10px] font-medium px-2.5 py-1.5 rounded-xl border border-primary/30 bg-primary/8 text-primary transition-all hover:bg-primary/15 active:scale-95"
              >
                Wallet
              </button>
            )}
            
            {isRecognized && (
              <div className="font-mono text-[10px] font-medium px-2 py-1 rounded-lg bg-secondary text-secondary-foreground">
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
              className={`flex-1 py-2.5 text-xs font-medium tracking-wide transition-all border-b-2 ${
                tab === t
                  ? "text-primary border-primary"
                  : "text-muted-foreground border-transparent hover:text-foreground"
              }`}
            >
              {t === "feed" ? "Feed" : "E-Identity"}
            </button>
          ))}
        </div>
      </header>

      {/* Phase progress bar */}
      <div className="mx-auto max-w-xl px-4">
        <div className="h-[2px] bg-border/40 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700 bg-gradient-to-r from-primary to-accent"
            style={{
              width: phase === "collecting" ? "15%" : phase === "forming" ? "35%" : phase === "stabilizing" ? `${35 + Math.min(65, stableCount / STABILITY_SNAPSHOTS * 65)}%` : "100%",
            }}
          />
        </div>
      </div>

      <div className="mx-auto max-w-xl px-4 py-3 pb-24">

        {/* Blockchain Identity Banner */}
        {isRecognized && (
          <div className="mb-4 bank-card-elevated overflow-hidden animate-in slide-in-from-top-4 fade-in duration-700">
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-2 w-2 rounded-full bg-accent" />
                <span className="text-[10px] font-medium tracking-wider uppercase text-accent">
                  {chain.txHash ? "Identity Anchored" : "Identity Recognized"}
                </span>
                <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-md bg-secondary text-secondary-foreground">
                  BASE
                </span>
              </div>

              <p className="text-sm text-muted-foreground mb-1.5">Identified as:</p>
              <div className="font-display text-3xl font-bold tracking-wider mb-2 text-foreground">
                HUMAN
              </div>
              {currentUsername ? (
                <>
                  <p className="text-base font-medium mb-1 text-accent">
                    I know you <span className="text-primary">@{currentUsername}</span>
                  </p>
                  <p className="text-sm mb-1.5 text-muted-foreground">
                    Welcome back. It's awesome you are here. <span className="font-semibold text-primary">HL</span> — Have Love. 💖
                  </p>
                </>
              ) : (
                <p className="text-base font-medium mb-1.5 text-accent">
                  I know you.
                </p>
              )}
              <p className="font-mono text-[11px] text-muted-foreground">
                Global Identity: {chain.displayId} · On-Chain Verified
              </p>

              {chain.txHash && (
                <div className="mt-3 pt-3 border-t border-border/50">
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
              <div className="bank-card p-4 mb-3 text-center space-y-2">
                <div className="text-[10px] font-medium tracking-wide uppercase text-primary">
                  Username Required
                </div>
                <p className="text-xs text-muted-foreground">
                  Set a username in your <span className="text-accent font-medium">Wallet</span> to post in the feed.
                </p>
                <button
                  onClick={() => navigate("/wallet")}
                  className="text-[11px] font-semibold px-4 py-2 rounded-xl bg-primary text-primary-foreground transition-all active:scale-95 hover:opacity-90"
                >
                  → Set Username
                </button>
              </div>
            ) : (
              <div className="bank-card p-4 mb-3">
                <textarea
                  value={compose}
                  onChange={e => setCompose(e.target.value)}
                  placeholder={isRecognized ? `Post as @${currentUsername}…` : "Interact naturally — your behavioral DNA is forming…"}
                  rows={3}
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none leading-relaxed"
                />
                {postError && (
                  <div className="text-xs font-mono mb-2 text-destructive">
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
                    className={`text-xs font-semibold rounded-xl px-5 py-1.5 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                      isRecognized && compose.trim()
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {isPosting ? "Posting…" : `Post · @${currentUsername}`}
                  </button>
                </div>
              </div>
            )}

            {/* Mini Chladni + Chain status */}
            <div className="flex items-center gap-3 bank-card p-3 mb-3">
              <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={56} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-primary">E-DNA Pattern</span>
                  <span className="font-mono text-[10px] font-medium text-accent">
                    {chain.phase === "recognized" ? "ON-CHAIN ✦" : chain.phase.toUpperCase()}
                  </span>
                </div>
                {proof?.hash && (
                  <div className="font-mono text-[11px] tracking-wider mt-0.5 text-primary/70">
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
                <PostCard
                  key={post.id}
                  post={post}
                  getClassColor={getClassColor}
                  currentUsername={currentUsername}
                  userAddress={chain.userWalletAddress || undefined}
                  onReplyPosted={(reply) => setPosts(prev => [reply, ...prev])}
                />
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
          <div className="pt-3 space-y-4">
            <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />

            {/* ── Top row: HeartBloom + Status side by side ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Heart-Bloom Visualizer */}
              <div className="bank-card p-3 flex flex-col items-center justify-center">
                <div className="relative">
                  <div className="rounded-xl overflow-hidden border border-border/50">
                    <HeartBloom
                      isRecognized={isRecognized}
                      isInteracting={chain.isInteracting}
                      identityHash={chain.identityHash}
                      size={200}
                    />
                  </div>
                  {isRecognized && (
                    <div className="absolute bottom-2 left-0 right-0 text-center">
                      <span className="glass px-2.5 py-0.5 rounded-lg font-mono text-[10px] tracking-widest text-accent">
                        {chain.displayId}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Right side: Status + Chladni */}
              <div className="flex flex-col gap-3">
                {/* Identity status badge */}
                {isVerificationRequired ? (
                  <div className="bank-card p-3">
                    <VerificationChallenge
                      ednaInstance={ednaInstance}
                      onVerified={() => chain.confirmVerification()}
                      isRegisteredDevice={true}
                      displayId={chain.displayId}
                    />
                  </div>
                ) : chain.phase === "unrecognized" || isGenesisPending ? (
                  <div className="bank-card p-3">
                    {!linkMode && !verificationPassed && !isGenesisPending && (
                      <>
                        <VerificationChallenge
                          ednaInstance={ednaInstance}
                          onVerified={() => setVerificationPassed(true)}
                        />
                        <div className="mt-2 text-center">
                          <button
                            onClick={() => setLinkMode(true)}
                            className="text-[10px] underline text-accent/70 transition-colors hover:text-accent"
                          >
                            Bereits eine Identität? Neues Gerät verknüpfen →
                          </button>
                        </div>
                      </>
                    )}

                    {linkMode && !linkVerified && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-2 rounded-full bg-accent" />
                          <span className="text-[10px] font-semibold tracking-wide uppercase text-accent">
                            Gerät verknüpfen
                          </span>
                        </div>
                        <p className="text-[11px] text-muted-foreground leading-relaxed">
                          Gib deine Human-ID von deinem anderen Gerät ein (z.B. <span className="text-accent">0xABCD1234</span>).
                        </p>
                        <input
                          type="text"
                          value={linkHumanId}
                          onChange={e => setLinkHumanId(e.target.value)}
                          placeholder="0x… (Human-ID eingeben)"
                          className="w-full bg-input border border-border rounded-xl text-sm font-mono px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none"
                        />
                        {chain.error && (
                          <div className="text-[10px] text-destructive">⚠ {chain.error}</div>
                        )}
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setLinkMode(false); setLinkHumanId(""); }}
                            className="flex-1 py-2 rounded-xl text-xs border border-border text-muted-foreground transition-all"
                          >
                            ← Zurück
                          </button>
                          <button
                            onClick={() => { if (linkHumanId.trim()) setLinkVerified(true); }}
                            disabled={!linkHumanId.trim()}
                            className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all disabled:opacity-40 ${
                              linkHumanId.trim() ? "bg-accent text-accent-foreground" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            Weiter → Verifikation
                          </button>
                        </div>
                      </div>
                    )}

                    {linkMode && linkVerified && (
                      <div>
                        <div className="text-[10px] text-center mb-2 text-accent">
                          Verknüpfe mit Identität: <span className="font-bold">{linkHumanId.trim().slice(0, 10)}…</span>
                        </div>
                        <VerificationChallenge
                          ednaInstance={ednaInstance}
                          onVerified={async () => {
                            let fullHumanId = linkHumanId.trim();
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
                  <div className="bank-card p-4 flex flex-col items-center gap-1 text-center">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">✦</span>
                      <span className="font-display text-sm font-bold tracking-wider text-accent">
                        IDENTIFIED AS HUMAN
                      </span>
                    </div>
                    <span className="text-xs font-medium text-accent">
                      I know you.
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground mt-1">
                      {chain.displayId} · Base Chain
                    </span>
                  </div>
                ) : (
                  <div className="bank-card p-4 text-xs text-muted-foreground text-center">
                    {chain.phase === "initializing" ? "Extracting Hardware DNA…" : 
                     chain.phase === "scanning" ? "Querying Blockchain…" :
                     chain.phase === "error" && chain.error !== "SYSTEM_WALLET_NEEDS_GAS" ? `Error: ${chain.error}` : 
                     chain.phase === "error" ? null : "Processing…"}
                  </div>
                )}

                {/* Chladni Pattern */}
                <div className="bank-card p-3 flex flex-col items-center">
                  <div className="rounded-xl overflow-hidden border border-border/30">
                    <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={140} />
                  </div>
                  <span className="mt-1.5 text-[9px] font-medium tracking-wider uppercase text-primary/60">
                    Behavioral DNA
                  </span>
                </div>
              </div>
            </div>

            {/* ── Stats row ── */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Events", value: proof?.events ?? 0, cls: "text-muted-foreground" },
                { label: "Signals", value: proof?.signalCount ?? 0, cls: "text-primary" },
                { label: "Stability", value: `${Math.min(stableCount, STABILITY_SNAPSHOTS)}/${STABILITY_SNAPSHOTS}`, cls: stableCount >= STABILITY_SNAPSHOTS ? "text-accent" : "text-primary/70" },
                { label: "Time", value: `${Math.floor(proof?.elapsed ?? 0)}s`, cls: "text-muted-foreground" },
              ].map((s, i) => (
                <div key={i} className="bank-card p-3 text-center">
                  <div className={`font-mono text-lg font-semibold ${s.cls}`}>{s.value}</div>
                  <div className="text-[9px] font-medium tracking-wider uppercase text-muted-foreground mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>

            {/* ── Session Mining + Signal Analysis side by side ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Session Mining */}
              {isRecognized && (
                <div className="bank-card p-4">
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
              <div className="bank-card p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-medium tracking-wide uppercase text-primary/70">
                    Live Signal Analysis
                  </span>
                  <span className="text-[9px] text-muted-foreground">● CORE · ○ device</span>
                </div>
                <SignalGrid signals={proof?.signals ?? {}} getClassColor={getClassColor} />
              </div>
            </div>

            {/* ── Contract info + Input row ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bank-card p-3">
                <div className="text-[9px] font-medium tracking-wide uppercase text-muted-foreground mb-2">Contracts</div>
                <div className="font-mono text-[9px] text-muted-foreground space-y-1.5">
                  <div className="flex justify-between">
                    <span>Registry</span>
                    <span className="text-accent/60">{getRegistryAddress().slice(0, 10)}…{getRegistryAddress().slice(-6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Mining</span>
                    <span className="text-primary/60">0x71C417…2AEeE</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Network</span>
                    <span className="text-accent/60">Base Mainnet</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Device Hash</span>
                    <span className="text-primary/60">{chain.deviceHash ? chain.deviceHash.slice(0, 10) + "…" : "—"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Wallet</span>
                    <span className="text-accent/60">{chain.userWalletAddress ? chain.userWalletAddress.slice(0, 10) + "…" : "—"}</span>
                  </div>
                </div>
              </div>

              <div className="bank-card p-3 flex flex-col justify-center">
                <div className="text-[9px] font-medium tracking-wide uppercase text-muted-foreground mb-2">Pattern Input</div>
                <input
                  type="text"
                  placeholder="Type to shape your pattern…"
                  className="w-full bg-input border border-border rounded-xl text-sm px-3 py-2.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/30"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <AppFooter />
    </div>
  );
}

/** Chain status badge component */
function ChainStatusBadge({ phase }: { phase: string }) {
  const colors: Record<string, { label: string; variant: string }> = {
    initializing: { label: "INIT", variant: "muted" },
    scanning: { label: "SCANNING", variant: "accent" },
    unrecognized: { label: "NEW DEVICE", variant: "primary" },
    "verification-required": { label: "VERIFY", variant: "primary" },
    "genesis-pending": { label: "GENESIS…", variant: "primary" },
    "genesis-verified": { label: "VERIFIED ✦", variant: "accent" },
    anchoring: { label: "ANCHORING…", variant: "accent" },
    recognized: { label: "✦ HUMAN", variant: "accent" },
    error: { label: "ERROR", variant: "destructive" },
  };

  const c = colors[phase] || colors.initializing;
  const isActive = phase === "recognized" || phase === "scanning";

  return (
    <div className={`text-[10px] font-medium tracking-wide px-2.5 py-1 rounded-full border flex items-center gap-1.5 ${
      c.variant === "accent" ? "border-accent/30 bg-accent/8 text-accent" :
      c.variant === "primary" ? "border-primary/30 bg-primary/8 text-primary" :
      c.variant === "destructive" ? "border-destructive/30 bg-destructive/8 text-destructive" :
      "border-border bg-secondary text-muted-foreground"
    }`}>
      <span className={`h-1.5 w-1.5 rounded-full ${
        c.variant === "accent" ? "bg-accent" :
        c.variant === "primary" ? "bg-primary" :
        c.variant === "destructive" ? "bg-destructive" :
        "bg-muted-foreground"
      } ${isActive ? "animate-pulse" : ""}`} />
      {c.label}
    </div>
  );
}

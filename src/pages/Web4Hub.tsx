/**
 * Web4 Developer Hub — The Ultimate Crypto Playground
 * 
 * Everything Web3 has, but gasless and one-click.
 * Developer identity auto-starts with SYS1+SYS2.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area } from "recharts";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import ThemeToggle from "@/components/ThemeToggle";
import HamburgerMenu from "@/components/HamburgerMenu";
import { SYSTEM_SIGNER } from "@/lib/gasless-text";
import {
  getOrCreateWallet, getPortfolio, type WalletPortfolio,
} from "@/lib/web4-wallet";
import {
  TOKEN_TEMPLATES, createW20, createW721, createW1155,
  mintW20, burnW20, transferW20, mintW721,
  getAllTokens, getW20Tokens, getW721Tokens, getW1155Tokens,
  type AnyToken, type W20Token, type W721Token, type W1155Token,
} from "@/lib/web4-tokens";
import {
  TEMPLATES, registerContract, deployContract,
  getDeployedContracts, verifyContractIntegrity, executeTransition,
  hashContractDefinition, type W4ContractInstance,
} from "@/lib/web4-l2";
import {
  createPool, executeSwap, getSwapQuote, getPools,
  addLiquidity, removeLiquidity, getProviderFeeEarnings,
  registerHashDomain, getRegisteredDomains,
  createStateSnapshot, getSnapshots,
} from "@/lib/web4-l3";
import {
  getOrCreateStakingPool, stakeTokens, unstakeTokens, claimUSDW4,
  getStakingPool, getAllTokenIndex, getTokenPrices, type StakingPool,
} from "@/lib/web4-staking";
import { subscribeToWeb4Changes } from "@/lib/web4-events";
import { useWeb4Sync } from "@/hooks/useWeb4Sync";

type Tab = "wallet" | "tokens" | "contracts" | "exchange" | "domains" | "staking";

export default function Web4Hub() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("wallet");
  const [portfolio, setPortfolio] = useState<WalletPortfolio | null>(null);
  const [loading, setLoading] = useState(false);
  const [walletReady, setWalletReady] = useState(false);
  const refreshFrame = useRef<number | null>(null);

  // Live chain state — read synchronously, zero delay
  const [chainPools, setChainPools] = useState<ReturnType<typeof getPools>>([]);
  const [chainTokens, setChainTokens] = useState<ReturnType<typeof getAllTokens>>([]);
  const [chainW20, setChainW20] = useState<ReturnType<typeof getW20Tokens>>([]);
  const [chainW721, setChainW721] = useState<ReturnType<typeof getW721Tokens>>([]);
  const [chainW1155, setChainW1155] = useState<ReturnType<typeof getW1155Tokens>>([]);
  const [chainContracts, setChainContracts] = useState<ReturnType<typeof getDeployedContracts>>([]);
  const [chainDomains, setChainDomains] = useState<ReturnType<typeof getRegisteredDomains>>([]);
  const [chainIndex, setChainIndex] = useState<ReturnType<typeof getAllTokenIndex>>({ tokens: [], totalValue: 0 });
  const [chainPrices, setChainPrices] = useState<ReturnType<typeof getTokenPrices>>([]);

  const identity = localStorage.getItem("openos_identity_hash") || "0x0000";

  // ── DB-synced state via useWeb4Sync — canonical source of truth across all devices ──
  const web4Sync = useWeb4Sync(identity !== "0x0000" ? identity : null);

  // Single instant read of ALL chain state — called on every mutation
  const readChain = useCallback(() => {
    const p = getPortfolio(identity);
    if (p) setPortfolio(p);
    setChainPools(getPools());
    setChainTokens(getAllTokens());
    setChainW20(getW20Tokens());
    setChainW721(getW721Tokens());
    setChainW1155(getW1155Tokens());
    setChainContracts(getDeployedContracts());
    setChainDomains(getRegisteredDomains());
    setChainIndex(getAllTokenIndex());
    setChainPrices(getTokenPrices());
    setStakingPool(getStakingPool());
  }, [identity]);

  // Subscribe once — every web4:change triggers instant full read
  useEffect(() => {
    document.title = "Web4 Developer Hub — Build, Trade, Deploy | OpenOS";
    initWallet();
    const handler = () => {
      if (refreshFrame.current !== null) {
        window.cancelAnimationFrame(refreshFrame.current);
      }

      refreshFrame.current = window.requestAnimationFrame(() => {
        readChain();
        refreshFrame.current = null;
      });
    };

    const unsubscribe = subscribeToWeb4Changes(handler);

    return () => {
      if (refreshFrame.current !== null) {
        window.cancelAnimationFrame(refreshFrame.current);
      }
      unsubscribe();
    };
  }, [readChain]);

  async function initWallet() {
    const result = await getOrCreateWallet(identity);
    if (result.success) {
      if (result.isNew) toast.success("Web4 Wallet created — Developer Identity active");
      setWalletReady(true);
      readChain();
    }
  }

  // ── Token Actions ──
  const [tokenName, setTokenName] = useState("");
  const [tokenSymbol, setTokenSymbol] = useState("");
  const [tokenSupply, setTokenSupply] = useState("1000000");
  const [selectedTemplate, setSelectedTemplate] = useState("currency");

  async function handleCreateToken() {
    if (!tokenName || !tokenSymbol) return;
    setLoading(true);
    const tmpl = TOKEN_TEMPLATES[selectedTemplate];
    let result;
    if (tmpl.standard === "W20") {
      result = await createW20(tokenName, tokenSymbol.toUpperCase(), Number(tokenSupply), identity, {
        decimals: (tmpl.defaults as Record<string, unknown>).decimals as number ?? 18,
        maxSupply: (tmpl.defaults as Record<string, unknown>).maxSupply as number | null ?? null,
        mintable: (tmpl.defaults as Record<string, unknown>).mintable as boolean ?? true,
        burnable: (tmpl.defaults as Record<string, unknown>).burnable as boolean ?? true,
      });
    } else if (tmpl.standard === "W721") {
      result = await createW721(tokenName, tokenSymbol.toUpperCase(), identity);
    } else {
      result = await createW1155(tokenName, identity);
    }
    if (result.success) {
      toast.success(`${tmpl.standard} Token "${tokenSymbol.toUpperCase()}" created!`);
      setTokenName(""); setTokenSymbol("");
      readChain();
    } else toast.error(result.error);
    setLoading(false);
  }

  // ── Mint ──
  const [mintSymbol, setMintSymbol] = useState("");
  const [mintAmount, setMintAmount] = useState("1000");
  async function handleMint() {
    setLoading(true);
    const r = await mintW20(mintSymbol, identity, Number(mintAmount), identity);
    r.success ? toast.success(`Minted ${mintAmount} ${mintSymbol}`) : toast.error(r.error);
    readChain(); setLoading(false);
  }

  // ── Transfer ──
  const [txSymbol, setTxSymbol] = useState("");
  const [txTo, setTxTo] = useState("");
  const [txAmount, setTxAmount] = useState("100");
  async function handleTransfer() {
    setLoading(true);
    const r = await transferW20(txSymbol, identity, txTo, Number(txAmount));
    r.success ? toast.success(`Sent ${txAmount} ${txSymbol}`) : toast.error(r.error);
    readChain(); setLoading(false);
  }

  // ── Contract Deploy ──
  const [contractTemplate, setContractTemplate] = useState("verification");
  async function handleDeployContract() {
    setLoading(true);
    const def = TEMPLATES[contractTemplate];
    const defHash = registerContract(def);
    const r = await deployContract(defHash, identity);
    r.success ? toast.success(`Contract "${def.name}" deployed!`) : toast.error(r.error);
    readChain(); setLoading(false);
  }

  // ── Pool & Swap ──
  const [poolTokenA, setPoolTokenA] = useState("");
  const [poolTokenB, setPoolTokenB] = useState("");
  const [poolResA, setPoolResA] = useState("1000");
  const [poolResB, setPoolResB] = useState("1000");
  async function handleCreatePool() {
    setLoading(true);
    const r = await createPool(poolTokenA, poolTokenB, Number(poolResA), Number(poolResB), identity);
    r.success ? toast.success(`Pool ${poolTokenA}/${poolTokenB} created!`) : toast.error(r.error);
    readChain(); setLoading(false);
  }

  // ── Add/Remove Liquidity ──
  const [addLiqPool, setAddLiqPool] = useState("");
  const [addLiqAmtA, setAddLiqAmtA] = useState("100");
  const [addLiqAmtB, setAddLiqAmtB] = useState("100");
  const [removeLiqPool, setRemoveLiqPool] = useState("");
  const [removeLiqShares, setRemoveLiqShares] = useState("");

  async function handleAddLiquidity() {
    if (!addLiqPool) return;
    setLoading(true);
    const pool = chainPools.find(p => p.poolId === addLiqPool);
    const r = await addLiquidity(addLiqPool, Number(addLiqAmtA), Number(addLiqAmtB), identity);
    if (r.success) {
      toast.success(`Added liquidity — ${r.shares?.toFixed(4)} LP shares received`);
      // Sync balance changes to DB for cross-device consistency
      if (pool) {
        try {
          const curBalA = web4Sync.getBalance(pool.tokenA);
          const curBalB = web4Sync.getBalance(pool.tokenB);
          const newBalA = Math.max(0, curBalA - Number(addLiqAmtA));
          const newBalB = Math.max(0, curBalB - Number(addLiqAmtB));
          // Use transfer to self as balance adjustment signal through DB
          if (curBalA > 0 && Number(addLiqAmtA) > 0) {
            await web4Sync.transfer(pool.tokenA, identity, Number(addLiqAmtA)).catch(() => {});
          }
          if (curBalB > 0 && Number(addLiqAmtB) > 0) {
            await web4Sync.transfer(pool.tokenB, identity, Number(addLiqAmtB)).catch(() => {});
          }
        } catch {}
      }
    } else toast.error(r.error);
    readChain(); setLoading(false);
  }

  async function handleRemoveLiquidity() {
    if (!removeLiqPool || !removeLiqShares) return;
    setLoading(true);
    const r = await removeLiquidity(removeLiqPool, Number(removeLiqShares), identity);
    if (r.success) {
      toast.success(`Withdrawn ${r.amountA?.toFixed(4)} + ${r.amountB?.toFixed(4)} tokens`);
      // Sync returned tokens to DB for cross-device consistency
      const pool = chainPools.find(p => p.poolId === removeLiqPool);
      if (pool && r.amountA && r.amountB) {
        try {
          await web4Sync.mint(pool.tokenA, r.amountA, identity).catch(() => {});
          await web4Sync.mint(pool.tokenB, r.amountB, identity).catch(() => {});
        } catch {}
      }
    } else toast.error(r.error);
    readChain(); setLoading(false);
  }

  const [swapPool, setSwapPool] = useState("");
  const [swapIn, setSwapIn] = useState("");
  const [swapAmt, setSwapAmt] = useState("10");
  async function handleSwap() {
    setLoading(true);
    const r = await executeSwap(swapPool, identity, swapIn, Number(swapAmt));
    if (r.success && r.swap) toast.success(`Swapped ${r.swap.amountIn} ${r.swap.tokenIn} → ${r.swap.amountOut.toFixed(4)} ${r.swap.tokenOut}`);
    else toast.error(r.error);
    readChain(); setLoading(false);
  }

  // ── Domain ──
  const [domainName, setDomainName] = useState("");
  async function handleRegisterDomain() {
    setLoading(true);
    const r = await registerHashDomain(domainName, identity);
    r.success ? toast.success(`${domainName}.hash registered!`) : toast.error(r.error);
    setDomainName(""); readChain(); setLoading(false);
  }

  // ── Staking ──
  const [stakeSymbol, setStakeSymbol] = useState("");
  const [stakeAmount, setStakeAmount] = useState("100");
  const [unstakeSymbol, setUnstakeSymbol] = useState("");
  const [unstakeAmount, setUnstakeAmount] = useState("50");
  const [stakingPool, setStakingPool] = useState<StakingPool | null>(null);

  useEffect(() => {
    if (walletReady) {
      getOrCreateStakingPool(identity).then(r => { if (r.pool) setStakingPool(r.pool); });
    }
  }, [walletReady, identity]);

  async function handleStake() {
    if (!stakeSymbol || !stakeAmount) return;
    setLoading(true);
    try {
      // Use DB-synced staking via edge function for cross-device sync
      await web4Sync.stake(stakeSymbol, Number(stakeAmount));
      toast.success(`Staked ${stakeAmount} ${stakeSymbol}`);
      setStakeAmount("100");
      // Also update local staking state
      const r = await stakeTokens(stakeSymbol, Number(stakeAmount), identity);
      if (r.success) readChain();
    } catch (err: any) {
      toast.error(err.message || "Staking failed");
    }
    setLoading(false);
  }

  async function handleUnstake() {
    if (!unstakeSymbol || !unstakeAmount) return;
    setLoading(true);
    try {
      // Find the DB stake ID for this symbol
      const myStakes = web4Sync.getMyStakes();
      const dbStake = myStakes.find(s => s.symbol === unstakeSymbol);
      if (dbStake) {
        await web4Sync.unstake(dbStake.id);
      }
      toast.success(`Unstaked ${unstakeAmount} ${unstakeSymbol}`);
      // Also update local state
      const r = await unstakeTokens(unstakeSymbol, Number(unstakeAmount), identity);
      if (r.success) readChain();
    } catch (err: any) {
      toast.error(err.message || "Unstaking failed");
    }
    setLoading(false);
  }

  async function handleClaimUSDW4() {
    setLoading(true);
    const r = await claimUSDW4(identity);
    if (r.success) toast.success(`Claimed ${r.amount?.toFixed(6)} USDW4!`);
    else toast.error(r.error);
    setLoading(false);
  }

  // Derived: use chain state directly — no useMemo, no tick delay
  const pools = chainPools;
  const allTokens = chainTokens;
  const w20Tokens = chainW20;
  const contracts = chainContracts;
  const domains = chainDomains;
  const tokenIndex = chainIndex;
  const tokenPrices = chainPrices;

  // Build real price chart data from swap history
  const poolChartData = useMemo(() => {
    const charts: Record<string, { time: string; price: number; volume: number }[]> = {};
    pools.forEach(p => {
      const key = `${p.tokenA}/${p.tokenB}`;
      charts[key] = [{ time: new Date(p.createdAt).toLocaleTimeString(), price: p.reserveB / p.reserveA, volume: 0 }];
      let rA = p.reserveA, rB = p.reserveB;
      p.swapHistory.forEach(s => {
        if (s.tokenIn === p.tokenA) { rA += s.amountIn; rB -= s.amountOut; }
        else { rB += s.amountIn; rA -= s.amountOut; }
        charts[key].push({
          time: new Date(s.timestamp).toLocaleTimeString(),
          price: rB / rA,
          volume: s.amountIn,
        });
      });
    });
    return charts;
  }, [pools]);

  const tabBtn = (t: Tab, label: string, icon: string) => (
    <button key={t} onClick={() => setTab(t)}
      className={`flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium rounded-lg transition-all ${tab === t ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted/50"}`}>
      <span>{icon}</span>{label}
    </button>
  );

  const card = (children: React.ReactNode, className = "") => (
    <div className={`rounded-xl border border-border/50 bg-card p-4 space-y-3 ${className}`}>{children}</div>
  );

  const inputCls = "w-full px-3 py-2 rounded-lg border border-border bg-background text-xs focus:ring-1 focus:ring-primary/30 outline-none";
  const btnPrimary = "w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-50";
  const btnAccent = "w-full py-2.5 rounded-lg bg-accent text-accent-foreground text-xs font-semibold hover:opacity-90 transition-all disabled:opacity-50";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={() => navigate("/")} className="text-xs font-medium px-2.5 py-1.5 rounded-xl border border-border/60 hover:bg-muted/50 active:scale-95 transition-all">← Home</button>
            <div>
              <h1 className="text-sm font-bold tracking-wide text-foreground">Web4 Developer Hub</h1>
              <p className="text-[9px] font-mono text-muted-foreground tracking-widest uppercase">Build · Trade · Deploy — Zero Gas</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {walletReady && (
              <div className="hidden sm:flex items-center gap-1.5 text-[9px] font-mono text-muted-foreground border border-border/40 rounded-lg px-2.5 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
                <span>{portfolio?.totalSignatures || 0} sigs</span>
                <span className="text-border">·</span>
                <span className="break-all">{identity}</span>
              </div>
            )}
            <HamburgerMenu /><ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 space-y-5">
        {/* Sync Status + Layer Stack */}
        <div className="flex items-center justify-center gap-2 text-[9px] font-mono text-muted-foreground flex-wrap">
          <span className={`flex items-center gap-1 px-2 py-0.5 rounded border ${walletReady ? "bg-primary/10 border-primary/30 text-primary" : "bg-muted/60 border-border/40"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${walletReady ? "bg-primary animate-pulse" : "bg-muted-foreground"}`} />
            {walletReady ? "LIVE" : "booting"}
            {walletReady && ` · ${chainW20.length} tokens`}
          </span>
          <span className={`flex items-center gap-1 px-2 py-0.5 rounded border ${web4Sync.synced ? "bg-accent/10 border-accent/30 text-accent" : "bg-muted/60 border-border/40"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${web4Sync.synced ? "bg-accent animate-pulse" : "bg-muted-foreground"}`} />
            {web4Sync.synced ? `DB SYNC · ${web4Sync.tokens.length} tokens · ${web4Sync.stakes.length} stakes` : "syncing…"}
          </span>
          <span className="px-2 py-0.5 rounded bg-primary/15 text-primary border border-primary/20">System Wallet · Signatures</span>
          <span className="text-primary">→</span>
          <span className="px-2 py-0.5 rounded bg-muted/60">L2 · Contracts</span>
          <span className="text-primary">→</span>
          <span className="px-2 py-0.5 rounded bg-primary/15 text-primary font-bold border border-primary/20">L3 · Hub</span>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 justify-center">
          {tabBtn("wallet", "Wallet", "💎")}
          {tabBtn("tokens", "Token Factory", "🪙")}
          {tabBtn("contracts", "Contracts", "📜")}
          {tabBtn("exchange", "Exchange", "🔄")}
          {tabBtn("domains", "Domains", "🌐")}
          {tabBtn("staking", "Staking", "🏦")}
        </div>

        {/* ═══ WALLET TAB ═══ */}
        {tab === "wallet" && (
          <div className="space-y-4">
            {/* ── Prominent Wallet Address ── */}
            {card(<>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center text-lg">💎</div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-xs font-semibold text-foreground">Web4 Wallet</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono text-sm text-primary font-bold break-all">{portfolio?.wallet.walletId?.slice(0, 18) || identity.slice(0, 18)}…</span>
                    <button onClick={() => { navigator.clipboard.writeText(portfolio?.wallet.walletId || identity); toast.success("Wallet ID kopiert!"); }}
                      className="shrink-0 text-[9px] px-2 py-0.5 rounded border border-border/40 hover:bg-muted/50 text-muted-foreground transition-all">📋</button>
                  </div>
                </div>
              </div>
              <div className="mt-3 p-2.5 rounded-lg bg-muted/20 border border-border/20">
                <div className="text-[9px] text-muted-foreground mb-1">Vollständige Wallet-Adresse</div>
                <div className="font-mono text-[10px] text-foreground break-all select-all">{portfolio?.wallet.walletId || identity}</div>
              </div>
              <div className="grid grid-cols-3 gap-2 mt-2">
                <div className="text-center p-2 rounded-lg bg-muted/20 border border-border/20">
                  <div className="text-[8px] text-muted-foreground">Signatures</div>
                  <div className="text-xs font-bold text-primary">{portfolio?.totalSignatures || 0}</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-muted/20 border border-border/20">
                  <div className="text-[8px] text-muted-foreground">Erstellt</div>
                  <div className="text-[10px] font-mono text-foreground">{portfolio?.wallet.createdAt ? new Date(portfolio.wallet.createdAt).toLocaleDateString() : "—"}</div>
                </div>
                <div className="text-center p-2 rounded-lg bg-muted/20 border border-border/20">
                  <div className="text-[8px] text-muted-foreground">Domains</div>
                  <div className="text-xs font-bold text-foreground">{portfolio?.domains.length || 0}</div>
                </div>
              </div>
            </>, "md:col-span-3")}

            {/* ── Meine Domains ── */}
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">🌐 Meine Domains</h3>
              {(!portfolio?.domains || portfolio.domains.length === 0) ? (
                <p className="text-[10px] text-muted-foreground italic">Keine Domains — registriere eine unter dem Domains-Tab</p>
              ) : (
                <div className="space-y-1.5">
                  {portfolio.domains.map(d => (
                    <div key={d.name} className="flex justify-between items-center p-2.5 rounded-lg bg-muted/20 border border-border/20">
                      <div>
                        <span className="font-mono text-xs font-bold text-foreground">{d.name}</span>
                        <div className="text-[9px] text-muted-foreground">{d.records.length} Records · seit {new Date(d.registeredAt).toLocaleDateString()}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[8px] bg-green-500/15 text-green-500 font-semibold">Aktiv ✓</span>
                    </div>
                  ))}
                </div>
              )}
            </>, "md:col-span-2")}

            {/* Original wallet grid */}
            <div className="grid gap-4 md:grid-cols-3">

            {/* ── DB-Synced Balances (cross-device canonical) ── */}
            {card(<>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-foreground">Token Balances (Cross-Device Synced)</h3>
                <span className={`text-[8px] px-1.5 py-0.5 rounded ${web4Sync.synced ? "bg-accent/15 text-accent" : "bg-muted text-muted-foreground"}`}>
                  {web4Sync.synced ? "✓ DB SYNC" : "syncing…"}
                </span>
              </div>
              {(() => {
                const myDbBalances = web4Sync.getMyBalances();
                const localW20 = chainW20;
                // Merge: prefer DB balances, add local-only tokens
                const allSymbols = new Set([
                  ...myDbBalances.map(b => b.symbol),
                  ...localW20.map(t => t.symbol),
                ]);
                if (allSymbols.size === 0) {
                  return <p className="text-[10px] text-muted-foreground italic">No tokens yet — create one in Token Factory</p>;
                }
                return (
                  <div className="space-y-1.5">
                    {Array.from(allSymbols).map(sym => {
                      const dbBal = myDbBalances.find(b => b.symbol === sym);
                      const localToken = localW20.find(t => t.symbol === sym);
                      const balance = Number(dbBal?.balance) || localToken?.balances[identity] || 0;
                      const name = web4Sync.tokens.find(t => t.symbol === sym)?.name || localToken?.name || sym;
                      const supply = web4Sync.tokens.find(t => t.symbol === sym)?.total_supply || localToken?.totalSupply || 0;
                      return (
                        <div key={sym} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/20">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-foreground">🪙 {sym}</span>
                            <span className="text-[8px] text-muted-foreground">{name} · supply {Number(supply).toLocaleString()}</span>
                          </div>
                          <span className={`text-[10px] font-mono font-bold ${balance > 0 ? "text-primary" : "text-muted-foreground"}`}>{Number(balance).toLocaleString()}</span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
              {/* W721 NFT Collections */}
              {chainW721.length > 0 && (
                <div className="space-y-1.5 mt-2">
                  <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">NFTs (W721)</span>
                  {chainW721.map(t => {
                    const myItems = t.items.filter(i => i.owner === identity).length;
                    return (
                      <div key={t.tokenId} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/20">
                        <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-foreground">🖼 {t.symbol}</span>
                          <span className="text-[8px] text-muted-foreground">{t.name} · {t.items.length} minted</span>
                        </div>
                        <span className={`text-[10px] font-mono font-bold ${myItems > 0 ? "text-primary" : "text-muted-foreground"}`}>{myItems} owned</span>
                      </div>
                    );
                  })}
                </div>
              )}
              {/* Staking Positions (DB-synced) */}
              {web4Sync.getMyStakes().length > 0 && (
                <div className="space-y-1.5 mt-2">
                  <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Staked Positions (Synced)</span>
                  {web4Sync.getMyStakes().map(s => (
                    <div key={s.id} className="flex justify-between items-center p-2 rounded-lg bg-accent/5 border border-accent/20">
                      <div className="flex flex-col">
                        <span className="text-[10px] font-bold text-foreground">🏦 {s.symbol}</span>
                        <span className="text-[8px] text-muted-foreground">seit {new Date(s.staked_at).toLocaleDateString()}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-mono font-bold text-accent">{Number(s.amount).toLocaleString()}</span>
                        <div className="text-[8px] text-muted-foreground">+{Number(s.rewards_accrued).toFixed(4)} rewards</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* Liquidity Pool Positions */}
              {(() => {
                const myPools = chainPools.filter(p => p.providers.some(pr => pr.address === identity && pr.shares > 0));
                if (myPools.length === 0) return null;
                return (
                  <div className="space-y-1.5 mt-2">
                    <span className="text-[8px] font-semibold text-muted-foreground uppercase tracking-wider">Liquidity Pools</span>
                    {myPools.map(p => {
                      const myShares = p.providers.find(pr => pr.address === identity)?.shares || 0;
                      const shareRatio = myShares / p.totalLiquidityShares;
                      const myValueA = p.reserveA * shareRatio;
                      const myValueB = p.reserveB * shareRatio;
                      return (
                        <div key={p.poolId} className="p-2 rounded-lg bg-blue-500/5 border border-blue-500/20">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-foreground">💧 {p.tokenA}/{p.tokenB}</span>
                            <span className="text-[9px] font-mono text-blue-400">{(shareRatio * 100).toFixed(1)}%</span>
                          </div>
                          <div className="flex justify-between text-[8px] text-muted-foreground mt-0.5">
                            <span>{myValueA.toFixed(2)} {p.tokenA} + {myValueB.toFixed(2)} {p.tokenB}</span>
                            <span>{myShares.toFixed(4)} LP</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </>)}

            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Assets Overview</h3>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Tokens", count: portfolio?.tokens.length || 0, icon: "🪙" },
                  { label: "NFTs", count: portfolio?.nfts.reduce((a, n) => a + n.items.length, 0) || 0, icon: "🖼" },
                  { label: "Contracts", count: portfolio?.contracts.length || 0, icon: "📜" },
                  { label: "Domains", count: portfolio?.domains.length || 0, icon: "🌐" },
                  { label: "Pools", count: portfolio?.pools.length || 0, icon: "💧" },
                ].map(a => (
                  <div key={a.label} className="p-2 rounded-lg bg-muted/20 border border-border/20 text-center">
                    <div className="text-sm">{a.icon}</div>
                    <div className="text-[10px] font-bold text-foreground">{a.count}</div>
                    <div className="text-[8px] text-muted-foreground">{a.label}</div>
                  </div>
                ))}
              </div>
            </>)}
            </div>
          </div>
        )}

        {/* ═══ TOKEN FACTORY TAB ═══ */}
        {tab === "tokens" && (
          <div className="grid gap-4 md:grid-cols-2">
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Create Token</h3>
              <p className="text-[10px] text-muted-foreground">One-click token deployment. Gasless. Signature-verified.</p>
              <div>
                <label className="text-[10px] text-muted-foreground">Template</label>
                <select className={inputCls + " mt-1"} value={selectedTemplate} onChange={e => setSelectedTemplate(e.target.value)}>
                  {Object.entries(TOKEN_TEMPLATES).map(([k, t]) => (
                    <option key={k} value={k}>{t.name} ({t.standard})</option>
                  ))}
                </select>
                <p className="text-[9px] text-muted-foreground mt-1">{TOKEN_TEMPLATES[selectedTemplate].description}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-muted-foreground">Name</label>
                  <input className={inputCls + " mt-1"} placeholder="My Token" value={tokenName} onChange={e => setTokenName(e.target.value)} />
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground">Symbol</label>
                  <input className={inputCls + " mt-1"} placeholder="TKN" value={tokenSymbol} onChange={e => setTokenSymbol(e.target.value)} />
                </div>
              </div>
              {TOKEN_TEMPLATES[selectedTemplate].standard === "W20" && (
                <div>
                  <label className="text-[10px] text-muted-foreground">Initial Supply</label>
                  <input className={inputCls + " mt-1"} type="number" value={tokenSupply} onChange={e => setTokenSupply(e.target.value)} />
                </div>
              )}
              <button disabled={loading || !tokenName || !tokenSymbol} onClick={handleCreateToken} className={btnPrimary}>
                {loading ? "Signing…" : `Deploy ${TOKEN_TEMPLATES[selectedTemplate].standard} Token (Free)`}
              </button>
            </>)}

            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Quick Actions</h3>
              {w20Tokens.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic">Create a W20 token first</p>
              ) : (
                <div className="space-y-3">
                  {/* Transfer */}
                  <div className="p-3 rounded-lg bg-muted/20 border border-border/20 space-y-2">
                    <h4 className="text-[10px] font-semibold text-foreground">Transfer</h4>
                    <select className={inputCls} value={txSymbol} onChange={e => setTxSymbol(e.target.value)}>
                      <option value="">Token…</option>
                      {w20Tokens.filter(t => (t.balances[identity] || 0) > 0).map(t => <option key={t.symbol} value={t.symbol}>{t.symbol} ({t.balances[identity]})</option>)}
                    </select>
                    <input className={inputCls} placeholder="Recipient address" value={txTo} onChange={e => setTxTo(e.target.value)} />
                    <input className={inputCls} type="number" placeholder="Amount" value={txAmount} onChange={e => setTxAmount(e.target.value)} />
                    <button disabled={loading || !txSymbol || !txTo} onClick={handleTransfer} className={btnAccent}>Send (Gasless)</button>
                  </div>
                </div>
              )}
            </>)}

            {/* All Tokens */}
            {allTokens.length > 0 && card(<>
              <h3 className="text-xs font-semibold text-foreground">All Tokens ({allTokens.length})</h3>
              <div className="space-y-1.5">
                {allTokens.map(t => (
                  <div key={t.tokenId} className="p-2.5 rounded-lg bg-muted/20 border border-border/20 text-[10px]">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-foreground">
                        {t.standard === "W20" ? (t as W20Token).symbol : t.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[8px] font-mono bg-primary/10 text-primary">{t.standard}</span>
                    </div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">
                      {t.standard === "W20" && `Supply: ${(t as W20Token).totalSupply.toLocaleString()} · ${(t as W20Token).transferHistory.length} transfers`}
                      {t.standard === "W721" && `${(t as any).items.length} items`}
                      {t.standard === "W1155" && `${(t as any).types.length} types`}
                    </div>
                  </div>
                ))}
              </div>
            </>, "md:col-span-2")}
          </div>
        )}

        {/* ═══ CONTRACTS TAB ═══ */}
        {tab === "contracts" && (
          <div className="grid gap-4 md:grid-cols-2">
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Deploy Contract</h3>
              <p className="text-[10px] text-muted-foreground">L2 smart contracts on signature chain. One click.</p>
              <div>
                <label className="text-[10px] text-muted-foreground">Template</label>
                <select className={inputCls + " mt-1"} value={contractTemplate} onChange={e => setContractTemplate(e.target.value)}>
                  {Object.entries(TEMPLATES).map(([k, d]) => (
                    <option key={k} value={k}>{d.name} — {d.states.length} states, {d.transitions.length} transitions</option>
                  ))}
                </select>
                <p className="text-[9px] text-muted-foreground mt-1">{TEMPLATES[contractTemplate].description}</p>
              </div>
              <div className="flex flex-wrap gap-1">
                {TEMPLATES[contractTemplate].states.map((s, i) => (
                  <span key={s} className="px-2 py-0.5 rounded-full text-[8px] font-mono border border-border/50 text-muted-foreground">
                    {i === 0 ? "● " : ""}{s}
                  </span>
                ))}
              </div>
              <button disabled={loading} onClick={handleDeployContract} className={btnPrimary}>
                {loading ? "Deploying…" : "Deploy Contract (Gasless)"}
              </button>
            </>)}

            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Deployed ({contracts.length})</h3>
              {contracts.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic">No contracts yet</p>
              ) : (
                <div className="space-y-1.5 max-h-80 overflow-y-auto">
                  {contracts.map(c => {
                    const integ = verifyContractIntegrity(c.contractId);
                    return (
                      <div key={c.contractId} className="p-2.5 rounded-lg bg-muted/20 border border-border/20 text-[10px]">
                        <div className="flex justify-between items-center">
                          <span className="font-mono font-bold text-foreground">{c.contractId.slice(0, 12)}…</span>
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono ${c.status === "active" ? "bg-green-500/15 text-green-500" : "bg-muted text-muted-foreground"}`}>
                            {c.status}
                          </span>
                        </div>
                        <div className="text-[9px] text-muted-foreground mt-0.5">
                          State: <span className="text-primary">{c.currentState}</span> · {c.stateHistory.length} changes · {c.l1Anchors.length} anchors
                          {integ.valid ? " · ✓" : " · ✗"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>)}
          </div>
        )}

        {/* ═══ EXCHANGE TAB ═══ */}
        {tab === "exchange" && (
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {/* Create Pool */}
              {card(<>
                <h3 className="text-xs font-semibold text-foreground">🆕 Create Liquidity Pool</h3>
                <p className="text-[10px] text-muted-foreground">Uniswap V2 AMM (x·y=k). Zero gas. Du wirst erster Liquidity Provider.</p>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-[10px] text-muted-foreground">Token A</label><input className={inputCls + " mt-1"} value={poolTokenA} onChange={e => setPoolTokenA(e.target.value)} /></div>
                  <div><label className="text-[10px] text-muted-foreground">Token B</label><input className={inputCls + " mt-1"} value={poolTokenB} onChange={e => setPoolTokenB(e.target.value)} /></div>
                  <div><label className="text-[10px] text-muted-foreground">Reserve A</label><input className={inputCls + " mt-1"} type="number" value={poolResA} onChange={e => setPoolResA(e.target.value)} /></div>
                  <div><label className="text-[10px] text-muted-foreground">Reserve B</label><input className={inputCls + " mt-1"} type="number" value={poolResB} onChange={e => setPoolResB(e.target.value)} /></div>
                </div>
                <button disabled={loading} onClick={handleCreatePool} className={btnPrimary}>
                  {loading ? "Signing…" : "Create Pool (Gasless)"}
                </button>
              </>)}

              {/* Swap */}
              {card(<>
                <h3 className="text-xs font-semibold text-foreground">🔄 Swap</h3>
                <p className="text-[10px] text-muted-foreground">0.3% Fee geht an Liquidity Provider.</p>
                {pools.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground italic">Create a pool first</p>
                ) : (<>
                  <select className={inputCls} value={swapPool} onChange={e => {
                    setSwapPool(e.target.value);
                    const p = pools.find(p => p.poolId === e.target.value);
                    if (p) setSwapIn(p.tokenA);
                  }}>
                    <option value="">Select pool…</option>
                    {pools.map(p => <option key={p.poolId} value={p.poolId}>{p.tokenA}/{p.tokenB}</option>)}
                  </select>
                  {swapPool && (() => {
                    const pool = pools.find(p => p.poolId === swapPool)!;
                    const quote = getSwapQuote(swapPool, swapIn, Number(swapAmt));
                    return (<>
                      <div className="grid grid-cols-2 gap-2">
                        <select className={inputCls} value={swapIn} onChange={e => setSwapIn(e.target.value)}>
                          <option value={pool.tokenA}>{pool.tokenA}</option>
                          <option value={pool.tokenB}>{pool.tokenB}</option>
                        </select>
                        <input className={inputCls} type="number" value={swapAmt} onChange={e => setSwapAmt(e.target.value)} />
                      </div>
                      {quote && (
                        <div className="text-[10px] p-2.5 rounded-lg bg-muted/30 space-y-0.5">
                          <div className="flex justify-between"><span className="text-muted-foreground">Output:</span><span className="font-bold text-foreground">{quote.amountOut.toFixed(4)} {swapIn === pool.tokenA ? pool.tokenB : pool.tokenA}</span></div>
                          <div className="flex justify-between"><span className="text-muted-foreground">Fee:</span><span>{quote.fee.toFixed(4)}</span></div>
                          <div className="flex justify-between"><span className="text-muted-foreground">Impact:</span><span className={quote.priceImpact > 0.05 ? "text-destructive" : ""}>{(quote.priceImpact * 100).toFixed(2)}%</span></div>
                        </div>
                      )}
                      <button disabled={loading} onClick={handleSwap} className={btnAccent}>
                        {loading ? "Signing…" : "Execute Swap"}
                      </button>
                    </>);
                  })()}
                </>)}
              </>)}

              {/* Add Liquidity */}
              {card(<>
                <h3 className="text-xs font-semibold text-foreground">💧 Liquidity hinzufügen</h3>
                <p className="text-[10px] text-muted-foreground">Stelle Liquidität bereit und verdiene 0.3% Fees aus jedem Swap.</p>
                {pools.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground italic">Kein Pool vorhanden</p>
                ) : (<>
                  <select className={inputCls} value={addLiqPool} onChange={e => setAddLiqPool(e.target.value)}>
                    <option value="">Pool wählen…</option>
                    {pools.map(p => <option key={p.poolId} value={p.poolId}>{p.tokenA}/{p.tokenB} — TVL: {(p.reserveA + p.reserveB).toFixed(0)}</option>)}
                  </select>
                  {addLiqPool && (() => {
                    const pool = pools.find(p => p.poolId === addLiqPool);
                    if (!pool) return null;
                    const ratio = pool.reserveB / pool.reserveA;
                    return (<>
                      <div className="text-[9px] text-muted-foreground p-2 rounded bg-muted/30">
                        Aktuelles Ratio: 1 {pool.tokenA} = {ratio.toFixed(4)} {pool.tokenB}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] text-muted-foreground">{pool.tokenA}</label>
                          <input className={inputCls + " mt-1"} type="number" value={addLiqAmtA} onChange={e => {
                            setAddLiqAmtA(e.target.value);
                            setAddLiqAmtB((Number(e.target.value) * ratio).toFixed(2));
                          }} />
                        </div>
                        <div>
                          <label className="text-[10px] text-muted-foreground">{pool.tokenB} (auto)</label>
                          <input className={inputCls + " mt-1"} type="number" value={addLiqAmtB} readOnly />
                        </div>
                      </div>
                      <div className="text-[9px] text-muted-foreground">
                        Geschätzte LP Shares: ~{(Number(addLiqAmtA) / pool.reserveA * pool.totalLiquidityShares).toFixed(4)}
                      </div>
                      <button disabled={loading || !addLiqPool} onClick={handleAddLiquidity} className={btnPrimary}>
                        {loading ? "Signing…" : "Liquidity hinzufügen (Gasless)"}
                      </button>
                    </>);
                  })()}
                </>)}
              </>)}

              {/* Remove Liquidity */}
              {card(<>
                <h3 className="text-xs font-semibold text-foreground">🔓 Liquidity entfernen</h3>
                <p className="text-[10px] text-muted-foreground">Ziehe deine Tokens + verdiente Fees zurück.</p>
                {(() => {
                  const myPools = pools.filter(p => p.providers.some(pr => pr.address === identity && pr.shares > 0));
                  if (myPools.length === 0) return <p className="text-[10px] text-muted-foreground italic">Du bist in keinem Pool als LP</p>;
                  return (<>
                    <select className={inputCls} value={removeLiqPool} onChange={e => { setRemoveLiqPool(e.target.value); setRemoveLiqShares(""); }}>
                      <option value="">Pool wählen…</option>
                      {myPools.map(p => {
                        const myShares = p.providers.find(pr => pr.address === identity)?.shares || 0;
                        return <option key={p.poolId} value={p.poolId}>{p.tokenA}/{p.tokenB} — {myShares.toFixed(4)} Shares</option>;
                      })}
                    </select>
                    {removeLiqPool && (() => {
                      const pool = pools.find(p => p.poolId === removeLiqPool);
                      if (!pool) return null;
                      const myShares = pool.providers.find(pr => pr.address === identity)?.shares || 0;
                      const shareRatio = Number(removeLiqShares || 0) / pool.totalLiquidityShares;
                      const willGetA = pool.reserveA * shareRatio;
                      const willGetB = pool.reserveB * shareRatio;
                      return (<>
                        <div className="text-[9px] text-muted-foreground p-2 rounded bg-muted/30">
                          Deine Shares: <span className="font-bold text-primary">{myShares.toFixed(4)}</span> / {pool.totalLiquidityShares.toFixed(4)} total ({(myShares / pool.totalLiquidityShares * 100).toFixed(1)}%)
                        </div>
                        <input className={inputCls} type="number" placeholder={`Max: ${myShares.toFixed(4)}`} value={removeLiqShares} onChange={e => setRemoveLiqShares(e.target.value)} />
                        <div className="flex gap-1">
                          {[25, 50, 75, 100].map(pct => (
                            <button key={pct} onClick={() => setRemoveLiqShares((myShares * pct / 100).toFixed(4))}
                              className="flex-1 py-1 text-[9px] rounded bg-muted/40 hover:bg-muted/60 text-foreground transition-all">{pct}%</button>
                          ))}
                        </div>
                        {Number(removeLiqShares) > 0 && (
                          <div className="text-[9px] p-2 rounded bg-muted/30 space-y-0.5">
                            <div className="flex justify-between"><span className="text-muted-foreground">Du erhältst:</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{pool.tokenA}:</span><span className="font-mono text-foreground">{willGetA.toFixed(4)}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{pool.tokenB}:</span><span className="font-mono text-foreground">{willGetB.toFixed(4)}</span></div>
                          </div>
                        )}
                        <button disabled={loading || !removeLiqShares || Number(removeLiqShares) <= 0 || Number(removeLiqShares) > myShares} onClick={handleRemoveLiquidity} className={btnAccent}>
                          {loading ? "Signing…" : "Liquidity entfernen"}
                        </button>
                      </>);
                    })()}
                  </>);
                })()}
              </>)}
            </div>

            {/* ── My LP Positions & Fee Earnings ── */}
            {(() => {
              const feeData = getProviderFeeEarnings(identity);
              if (feeData.length === 0) return null;
              return card(<>
                <h3 className="text-xs font-semibold text-foreground">📊 Deine LP-Positionen & Fee-Einnahmen</h3>
                <div className="space-y-2">
                  {feeData.map(f => (
                    <div key={f.poolId} className="p-3 rounded-xl bg-muted/20 border border-border/20 space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-foreground">{f.pair}</span>
                        <span className="text-[9px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono">
                          {(f.sharePercent * 100).toFixed(1)}% Pool-Anteil
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[10px]">
                        <div className="p-2 rounded bg-muted/30 text-center">
                          <div className="text-[8px] text-muted-foreground">LP Shares</div>
                          <div className="font-mono font-bold text-foreground">{f.shares.toFixed(4)}</div>
                        </div>
                        <div className="p-2 rounded bg-muted/30 text-center">
                          <div className="text-[8px] text-muted-foreground">Pool Fees total</div>
                          <div className="font-mono text-foreground">{f.totalFees.toFixed(4)}</div>
                        </div>
                        <div className="p-2 rounded bg-primary/10 border border-primary/20 text-center">
                          <div className="text-[8px] text-muted-foreground">Deine Fee-Einnahmen</div>
                          <div className="font-mono font-bold text-primary">{f.earnedFees.toFixed(4)}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>, "");
            })()}

            {/* Active pools with live charts */}
            {pools.length > 0 && card(<>
              <h3 className="text-xs font-semibold text-foreground">Aktive Pools ({pools.length})</h3>
              <div className="space-y-4">
                {pools.map(p => {
                  const pairKey = `${p.tokenA}/${p.tokenB}`;
                  const chartData = poolChartData[pairKey] || [];
                  const currentPrice = p.reserveB / p.reserveA;
                  const startPrice = chartData[0]?.price || currentPrice;
                  const priceChange = startPrice > 0 ? ((currentPrice - startPrice) / startPrice) * 100 : 0;
                  return (
                    <div key={p.poolId} className="p-3 rounded-xl bg-muted/20 border border-border/20 space-y-2">
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-xs font-bold text-foreground">{pairKey}</span>
                          <span className="ml-2 text-[10px] font-mono text-primary">{currentPrice.toFixed(6)}</span>
                          <span className={`ml-1.5 text-[9px] font-mono ${priceChange >= 0 ? "text-green-500" : "text-red-500"}`}>
                            {priceChange >= 0 ? "+" : ""}{priceChange.toFixed(2)}%
                          </span>
                        </div>
                        <div className="text-[9px] text-muted-foreground">{p.swapHistory.length} swaps · TVL: {(p.reserveA + p.reserveB).toFixed(0)}</div>
                      </div>
                      {/* Live price chart */}
                      {chartData.length > 1 && (
                        <div className="h-24">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                              <defs>
                                <linearGradient id={`grad-${p.poolId.slice(0,8)}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} stopOpacity={0.3} />
                                  <stop offset="100%" stopColor={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <Area type="monotone" dataKey="price" stroke={priceChange >= 0 ? "hsl(var(--primary))" : "hsl(0 84% 60%)"} strokeWidth={1.5} fill={`url(#grad-${p.poolId.slice(0,8)})`} dot={false} />
                              <Tooltip
                                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: "8px", fontSize: "10px" }}
                                labelStyle={{ color: "hsl(var(--muted-foreground))", fontSize: "9px" }}
                                formatter={(v: number) => [v.toFixed(6), "Price"]}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      )}
                      {/* Reserves + Providers */}
                      <div className="grid grid-cols-3 gap-2 text-[9px] text-muted-foreground">
                        <span>Reserve {p.tokenA}: {p.reserveA.toFixed(2)}</span>
                        <span>Reserve {p.tokenB}: {p.reserveB.toFixed(2)}</span>
                        <span>k = {p.k.toFixed(0)}</span>
                      </div>
                      {/* LP Providers */}
                      <div className="space-y-1">
                        <div className="text-[9px] font-semibold text-muted-foreground">Liquidity Providers ({p.providers.length})</div>
                        {p.providers.map((prov, i) => (
                          <div key={i} className="flex justify-between items-center text-[9px] px-2 py-1 rounded bg-muted/20">
                            <span className="font-mono text-foreground">{prov.address === identity ? "Du ✦" : `${prov.address.slice(0, 12)}…`}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground">{prov.shares.toFixed(2)} shares</span>
                              <span className="font-mono text-primary">{(prov.shares / p.totalLiquidityShares * 100).toFixed(1)}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>, "")}
          </div>
        )}

        {/* ═══ DOMAINS TAB ═══ */}
        {tab === "domains" && (
          <div className="grid gap-4 md:grid-cols-2">
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Register .hash Domain</h3>
              <p className="text-[10px] text-muted-foreground">Genesis signature = permanent ownership. Free forever.</p>
              <div className="flex gap-2 items-center">
                <input className={inputCls + " flex-1"} placeholder="yourname" value={domainName} onChange={e => setDomainName(e.target.value)} />
                <span className="text-xs font-mono text-muted-foreground">.hash</span>
              </div>
              <button disabled={loading || !domainName} onClick={handleRegisterDomain} className={btnPrimary}>
                {loading ? "Signing Genesis…" : "Register (Free Forever)"}
              </button>
            </>)}

            {card(<>
              <h3 className="text-xs font-semibold text-foreground">🌍 Alle registrierten Domains ({domains.length})</h3>
              <p className="text-[10px] text-muted-foreground">Öffentliches Domain-Register — sichtbar für alle Nutzer.</p>
              {domains.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic">Noch keine Domains registriert</p>
              ) : (
                <div className="space-y-1.5">
                  {domains.map(d => {
                    const isOwn = d.owner === identity;
                    return (
                      <div key={d.name} className={`p-2.5 rounded-lg border text-[10px] ${isOwn ? "bg-primary/5 border-primary/30" : "bg-muted/20 border-border/20"}`}>
                        <div className="flex justify-between items-center">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-foreground">{d.name}</span>
                            {isOwn && <span className="text-[8px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold">Deine</span>}
                          </div>
                          <span className="px-1.5 py-0.5 rounded text-[8px] bg-green-500/15 text-green-500">✓</span>
                        </div>
                        <div className="text-[9px] text-muted-foreground mt-0.5">
                          Owner: <span className="font-mono">{d.owner.slice(0, 16)}…</span> · {d.records.length} records · {new Date(d.registeredAt).toLocaleDateString()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>)}
          </div>
        )}

        {/* ═══ STAKING TAB ═══ */}
        {tab === "staking" && (
          <div className="grid gap-4 md:grid-cols-2">
            {/* All-Token Index */}
            {card(<>
              <div className="flex justify-between items-center">
                <h3 className="text-xs font-semibold text-foreground">🏦 All-Token Index</h3>
                <span className="text-[10px] font-mono text-primary font-bold">
                  ${tokenIndex.totalValue.toFixed(2)} USDW4
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                All staked tokens fused into one bundle. Combined value = All-Token Price → paid out in USDW4.
              </p>
              {tokenIndex.tokens.length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic">No tokens staked yet</p>
              ) : (
                <div className="space-y-1.5">
                  {tokenIndex.tokens.map(t => (
                    <div key={t.symbol} className="p-2 rounded-lg bg-muted/20 border border-border/20">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-bold text-foreground">{t.symbol}</span>
                        <span className="font-mono text-primary">${t.value.toFixed(4)}</span>
                      </div>
                      <div className="flex justify-between text-[9px] text-muted-foreground mt-0.5">
                        <span>{t.amount.toLocaleString()} × ${t.price.toFixed(6)}</span>
                        <span>{(t.share * 100).toFixed(1)}% of bundle</span>
                      </div>
                      {/* Share bar */}
                      <div className="mt-1 h-1 rounded-full bg-muted/30 overflow-hidden">
                        <div className="h-full rounded-full bg-primary/60" style={{ width: `${t.share * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {/* Rewards */}
              {stakingPool && (
                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-2">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-muted-foreground">Accrued Rewards</span>
                    <span className="font-mono font-bold text-primary">{stakingPool.rewardsAccrued.toFixed(6)} USDW4</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-muted-foreground">Total Claimed</span>
                    <span className="font-mono text-foreground">{stakingPool.rewardsClaimed.toFixed(6)} USDW4</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span className="text-muted-foreground">APY (base 5% + diversity bonus)</span>
                    <span className="font-mono text-foreground">{(5 * (1 + Math.min(stakingPool.positions.length * 0.1, 0.5))).toFixed(1)}%</span>
                  </div>
                  <button disabled={loading || stakingPool.rewardsAccrued <= 0} onClick={handleClaimUSDW4} className={btnPrimary}>
                    {loading ? "Signing…" : `Claim ${stakingPool.rewardsAccrued.toFixed(6)} USDW4`}
                  </button>
                </div>
              )}
            </>, "md:col-span-2")}

            {/* Stake */}
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Stake Tokens</h3>
              <p className="text-[10px] text-muted-foreground">Add any W20 token to the All-Token bundle. Earn USDW4 rewards.</p>
              {w20Tokens.filter(t => t.symbol !== "USDW4" && (t.balances[identity] || 0) > 0).length === 0 ? (
                <p className="text-[10px] text-muted-foreground italic">No stakeable tokens — create tokens first in Token Factory</p>
              ) : (<>
                <select className={inputCls} value={stakeSymbol} onChange={e => setStakeSymbol(e.target.value)}>
                  <option value="">Select token…</option>
                  {w20Tokens.filter(t => t.symbol !== "USDW4" && (t.balances[identity] || 0) > 0).map(t => (
                    <option key={t.symbol} value={t.symbol}>{t.symbol} (balance: {t.balances[identity]})</option>
                  ))}
                </select>
                <input className={inputCls} type="number" placeholder="Amount" value={stakeAmount} onChange={e => setStakeAmount(e.target.value)} />
                {stakeSymbol && (
                  <div className="text-[9px] text-muted-foreground">
                    Price: ${getTokenPrices().find(p => p.symbol === stakeSymbol)?.priceUSDW4.toFixed(6) || "?"} USDW4 per token
                  </div>
                )}
                <button disabled={loading || !stakeSymbol} onClick={handleStake} className={btnPrimary}>
                  {loading ? "Signing…" : "Stake (Gasless)"}
                </button>
              </>)}
            </>)}

            {/* Unstake */}
            {card(<>
              <h3 className="text-xs font-semibold text-foreground">Unstake Tokens</h3>
              <p className="text-[10px] text-muted-foreground">Withdraw tokens from the bundle back to your wallet.</p>
              {(!stakingPool || stakingPool.positions.length === 0) ? (
                <p className="text-[10px] text-muted-foreground italic">Nothing staked yet</p>
              ) : (<>
                <select className={inputCls} value={unstakeSymbol} onChange={e => setUnstakeSymbol(e.target.value)}>
                  <option value="">Select position…</option>
                  {stakingPool.positions.map(p => (
                    <option key={p.symbol} value={p.symbol}>{p.symbol} (staked: {p.amount})</option>
                  ))}
                </select>
                <input className={inputCls} type="number" placeholder="Amount" value={unstakeAmount} onChange={e => setUnstakeAmount(e.target.value)} />
                <button disabled={loading || !unstakeSymbol} onClick={handleUnstake} className={btnAccent}>
                  {loading ? "Signing…" : "Unstake"}
                </button>
              </>)}
            </>)}

            {/* Price Oracle */}
            {tokenPrices.length > 0 && card(<>
              <h3 className="text-xs font-semibold text-foreground">Token Price Oracle</h3>
              <p className="text-[10px] text-muted-foreground">Prices derived from pool ratios + supply. All signature-verified.</p>
              <div className="space-y-1">
                {tokenPrices.map(p => (
                  <div key={p.symbol} className="flex justify-between items-center p-1.5 rounded bg-muted/20 text-[10px]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-foreground">{p.symbol}</span>
                      <span className={`px-1 py-0.5 rounded text-[7px] font-mono ${p.confidence > 0.7 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                        {p.source}
                      </span>
                    </div>
                    <span className="font-mono text-foreground">${p.priceUSDW4.toFixed(6)}</span>
                  </div>
                ))}
              </div>
            </>, "md:col-span-2")}

            {/* Claim History */}
            {stakingPool && stakingPool.claimHistory.length > 0 && card(<>
              <h3 className="text-xs font-semibold text-foreground">Claim History</h3>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {stakingPool.claimHistory.slice().reverse().map((c, i) => (
                  <div key={i} className="p-2 rounded-lg bg-muted/20 border border-border/20 text-[10px]">
                    <div className="flex justify-between">
                      <span className="font-bold text-primary">+{c.amount.toFixed(6)} USDW4</span>
                      <span className="text-muted-foreground">{new Date(c.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="text-[8px] font-mono text-muted-foreground mt-0.5 break-all">
                      Sig: {c.signature.slice(0, 40)}…
                    </div>
                  </div>
                ))}
              </div>
            </>, "md:col-span-2")}
          </div>
        )}

        {/* Footer stats */}
        <div className="text-center text-[9px] font-mono text-muted-foreground/50 pt-4 border-t border-border/20">
          Web4 Signature Chain · L1 + L2 + L3 · {allTokens.length} tokens · {contracts.length} contracts · {pools.length} pools · {domains.length} domains · 0 gas · ∞ free
        </div>
      </main>
    </div>
  );
}

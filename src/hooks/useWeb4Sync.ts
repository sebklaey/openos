/**
 * useWeb4Sync — Universal Realtime Web4 State
 * 
 * Architecture:
 * 1. DB is the SOLE source of truth
 * 2. All mutations → web4-sync Edge Function → DB write → Realtime broadcast
 * 3. Supabase Realtime pushes changes to ALL connected clients instantly (<50ms)
 * 4. No localStorage dependency — pure DB-driven state
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

// ── Types ──

export interface Web4Token {
  token_id: string;
  standard: string;
  name: string;
  symbol: string;
  decimals: number;
  total_supply: number;
  max_supply: number | null;
  creator: string;
  mintable: boolean;
  burnable: boolean;
  sealed: boolean;
  paused: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  creation_signature: string;
}

export interface Web4Balance {
  identity_hash: string;
  symbol: string;
  balance: number;
}

export interface Web4Order {
  id: string;
  identity_hash: string;
  pair: string;
  side: string;
  amount: number;
  price: number;
  filled: number;
  status: string;
  signature: string;
  created_at: string;
}

export interface Web4Transfer {
  id: string;
  symbol: string;
  from_identity: string;
  to_identity: string;
  amount: number;
  signature: string;
  sig_hash: string | null;
  created_at: string;
}

export interface Web4StakePosition {
  id: string;
  identity_hash: string;
  symbol: string;
  amount: number;
  staked_at: string;
  rewards_accrued: number;
  rewards_claimed: number;
  price_at_stake: number;
  stake_signature: string;
}

export interface Web4StateLog {
  id: string;
  mutation_type: string;
  identity_hash: string;
  payload: Record<string, unknown>;
  signature: string;
  sig_hash: string | null;
  created_at: string;
}

const SYNC_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/web4-sync`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ── Mutation API ──

async function mutate(mutation: string, identity_hash: string, payload: Record<string, unknown>) {
  const resp = await fetch(SYNC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "apikey": ANON_KEY },
    body: JSON.stringify({ mutation, identity_hash, payload }),
  });
  const data = await resp.json();
  if (!resp.ok) throw new Error(data.error || "Mutation failed");
  return data;
}

// ── Hook ──

export function useWeb4Sync(identityHash: string | null) {
  const [tokens, setTokens] = useState<Web4Token[]>([]);
  const [balances, setBalances] = useState<Web4Balance[]>([]);
  const [orders, setOrders] = useState<Web4Order[]>([]);
  const [recentTransfers, setRecentTransfers] = useState<Web4Transfer[]>([]);
  const [stakes, setStakes] = useState<Web4StakePosition[]>([]);
  const [stateLog, setStateLog] = useState<Web4StateLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [synced, setSynced] = useState(false);

  // ── Loaders — each table has its own fetcher for granular Realtime refresh ──

  const loadTokens = useCallback(async () => {
    const { data } = await supabase.from("web4_tokens").select("*").order("created_at", { ascending: false });
    if (data) setTokens(data as unknown as Web4Token[]);
  }, []);

  const loadBalances = useCallback(async () => {
    const { data } = await supabase.from("web4_balances").select("*");
    if (data) setBalances(data as unknown as Web4Balance[]);
  }, []);

  const loadOrders = useCallback(async () => {
    const { data } = await supabase.from("web4_orders").select("*").in("status", ["open", "partial"]).order("created_at", { ascending: false });
    if (data) setOrders(data as unknown as Web4Order[]);
  }, []);

  const loadTransfers = useCallback(async () => {
    const { data } = await supabase.from("web4_transfers").select("*").order("created_at", { ascending: false }).limit(100);
    if (data) setRecentTransfers(data as unknown as Web4Transfer[]);
  }, []);

  const loadStakes = useCallback(async () => {
    const { data } = await supabase.from("web4_staking").select("*");
    if (data) setStakes(data as unknown as Web4StakePosition[]);
  }, []);

  const loadStateLog = useCallback(async () => {
    const { data } = await supabase.from("web4_state_log").select("*").order("created_at", { ascending: false }).limit(50);
    if (data) setStateLog(data as unknown as Web4StateLog[]);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadTokens(), loadBalances(), loadOrders(), loadTransfers(), loadStakes(), loadStateLog()]);
    setSynced(true);
    setLoading(false);
  }, [loadTokens, loadBalances, loadOrders, loadTransfers, loadStakes, loadStateLog]);

  // ── Initial Load ──
  useEffect(() => { loadAll(); }, [loadAll]);

  // ── Realtime Subscriptions — granular per-table refresh ──
  useEffect(() => {
    const channel = supabase.channel("web4-universal-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_tokens" }, () => loadTokens())
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_balances" }, () => loadBalances())
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_orders" }, () => loadOrders())
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_transfers" }, () => loadTransfers())
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_staking" }, () => loadStakes())
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_state_log" }, () => loadStateLog())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [loadTokens, loadBalances, loadOrders, loadTransfers, loadStakes, loadStateLog]);

  // ── Public mutation methods ──

  const createToken = useCallback(async (payload: {
    symbol: string; name: string; standard?: string;
    total_supply?: number; max_supply?: number; decimals?: number;
    mintable?: boolean; burnable?: boolean;
  }) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("create-token", identityHash, payload);
  }, [identityHash]);

  const transfer = useCallback(async (symbol: string, to: string, amount: number) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("transfer", identityHash, { symbol, to, amount });
  }, [identityHash]);

  const mint = useCallback(async (symbol: string, amount: number, to?: string) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("mint", identityHash, { symbol, amount, to });
  }, [identityHash]);

  const seal = useCallback(async (symbol: string) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("seal", identityHash, { symbol });
  }, [identityHash]);

  const placeOrder = useCallback(async (pair: string, side: string, amount: number, price: number) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("place-order", identityHash, { pair, side, amount, price });
  }, [identityHash]);

  const cancelOrder = useCallback(async (orderId: string) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("cancel-order", identityHash, { orderId });
  }, [identityHash]);

  const stake = useCallback(async (symbol: string, amount: number) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("stake", identityHash, { symbol, amount });
  }, [identityHash]);

  const unstake = useCallback(async (stakeId: string) => {
    if (!identityHash) throw new Error("No identity");
    return mutate("unstake", identityHash, { stakeId });
  }, [identityHash]);

  // ── Helpers ──

  const getBalance = useCallback((symbol: string): number => {
    if (!identityHash) return 0;
    const b = balances.find(b => b.identity_hash === identityHash && b.symbol === symbol);
    return Number(b?.balance) || 0;
  }, [identityHash, balances]);

  const getMyBalances = useCallback((): Web4Balance[] => {
    if (!identityHash) return [];
    return balances.filter(b => b.identity_hash === identityHash && Number(b.balance) > 0);
  }, [identityHash, balances]);

  const getAllBalancesForSymbol = useCallback((symbol: string): Web4Balance[] => {
    return balances.filter(b => b.symbol === symbol && Number(b.balance) > 0);
  }, [balances]);

  const getMyOrders = useCallback((): Web4Order[] => {
    if (!identityHash) return [];
    return orders.filter(o => o.identity_hash === identityHash);
  }, [identityHash, orders]);

  const getMyStakes = useCallback((): Web4StakePosition[] => {
    if (!identityHash) return [];
    return stakes.filter(s => s.identity_hash === identityHash);
  }, [identityHash, stakes]);

  const getTokenBySymbol = useCallback((symbol: string): Web4Token | undefined => {
    return tokens.find(t => t.symbol === symbol);
  }, [tokens]);

  const getTotalHolders = useCallback((symbol: string): number => {
    return balances.filter(b => b.symbol === symbol && Number(b.balance) > 0).length;
  }, [balances]);

  return {
    // State (live-synced across ALL users via Realtime)
    tokens,
    balances,
    orders,
    recentTransfers,
    stakes,
    stateLog,
    loading,
    synced,

    // Mutations (Edge Function → DB → Realtime → all clients)
    createToken,
    transfer,
    mint,
    seal,
    placeOrder,
    cancelOrder,
    stake,
    unstake,

    // Helpers
    getBalance,
    getMyBalances,
    getAllBalancesForSymbol,
    getMyOrders,
    getMyStakes,
    getTokenBySymbol,
    getTotalHolders,
    reload: loadAll,
  };
}

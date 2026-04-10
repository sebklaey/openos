/**
 * useWeb4Sync — Realtime Web4 State Synchronization
 * 
 * Architecture:
 * 1. DB is the canonical source of truth (not localStorage)
 * 2. All mutations go through the web4-sync Edge Function
 * 3. Supabase Realtime broadcasts changes to all clients
 * 4. localStorage is just a fast local cache
 * 
 * This ensures all 5M+ users see the exact same state in real-time.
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
  sealed: boolean;
  created_at: string;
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
  created_at: string;
}

export interface Web4Transfer {
  id: string;
  symbol: string;
  from_identity: string;
  to_identity: string;
  amount: number;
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
}

const SYNC_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/web4-sync`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ── Mutation API ──

async function mutate(mutation: string, identity_hash: string, payload: Record<string, unknown>) {
  const resp = await fetch(SYNC_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "apikey": ANON_KEY,
    },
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
  const [loading, setLoading] = useState(true);
  const [synced, setSynced] = useState(false);
  const migrationDone = useRef(false);

  // ── Initial Load ──
  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    setLoading(true);
    try {
      const [tokRes, balRes, ordRes, txRes, stRes] = await Promise.all([
        supabase.from("web4_tokens").select("*").order("created_at", { ascending: false }),
        supabase.from("web4_balances").select("*"),
        supabase.from("web4_orders").select("*").eq("status", "open").order("created_at", { ascending: false }),
        supabase.from("web4_transfers").select("*").order("created_at", { ascending: false }).limit(50),
        supabase.from("web4_staking").select("*"),
      ]);

      if (tokRes.data) setTokens(tokRes.data as unknown as Web4Token[]);
      if (balRes.data) setBalances(balRes.data as unknown as Web4Balance[]);
      if (ordRes.data) setOrders(ordRes.data as unknown as Web4Order[]);
      if (txRes.data) setRecentTransfers(txRes.data as unknown as Web4Transfer[]);
      if (stRes.data) setStakes(stRes.data as unknown as Web4StakePosition[]);
      setSynced(true);
    } catch (err) {
      console.warn("[Web4Sync] Initial load failed:", err);
    }
    setLoading(false);
  }

  // ── Realtime Subscriptions ──
  useEffect(() => {
    const channel = supabase.channel("web4-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_tokens" }, () => {
        supabase.from("web4_tokens").select("*").order("created_at", { ascending: false })
          .then(({ data }) => { if (data) setTokens(data as unknown as Web4Token[]); });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_balances" }, () => {
        supabase.from("web4_balances").select("*")
          .then(({ data }) => { if (data) setBalances(data as unknown as Web4Balance[]); });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "web4_orders" }, () => {
        supabase.from("web4_orders").select("*").eq("status", "open").order("created_at", { ascending: false })
          .then(({ data }) => { if (data) setOrders(data as unknown as Web4Order[]); });
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "web4_transfers" }, (payload) => {
        setRecentTransfers(prev => [payload.new as unknown as Web4Transfer, ...prev].slice(0, 50));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // ── One-time migration from localStorage → DB ──
  useEffect(() => {
    if (!identityHash || migrationDone.current || !synced) return;
    migrationDone.current = true;

    // Check if DB already has tokens
    if (tokens.length > 0) return;

    // Read localStorage tokens and push to DB
    try {
      const rawTokens = localStorage.getItem("web4_tokens");
      if (!rawTokens) return;
      
      const localTokens = JSON.parse(rawTokens);
      if (!Array.isArray(localTokens) || localTokens.length === 0) return;

      const tokenPayload = localTokens.map((t: any) => ({
        tokenId: t.tokenId,
        standard: t.standard,
        name: t.name,
        symbol: t.symbol,
        decimals: t.decimals,
        totalSupply: t.totalSupply,
        maxSupply: t.maxSupply,
        creator: t.creator,
        creationSignature: t.creationSignature,
        mintable: t.mintable,
        burnable: t.burnable,
      }));

      // Build balances from tokens
      const balancesPayload: Record<string, Record<string, number>> = {};
      for (const t of localTokens) {
        if (t.balances && typeof t.balances === "object") {
          balancesPayload[t.symbol] = t.balances;
        }
      }

      mutate("sync-local", identityHash, { tokens: tokenPayload, balances: balancesPayload })
        .then(() => {
          console.log("[Web4Sync] ✓ localStorage → DB migration complete");
          loadAll();
        })
        .catch((err) => console.warn("[Web4Sync] Migration failed:", err));
    } catch {}
  }, [identityHash, synced, tokens.length]);

  // ── Public mutation methods ──

  const createToken = useCallback(async (payload: {
    symbol: string; name: string; standard?: string;
    total_supply?: number; max_supply?: number; mintable?: boolean;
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

  // ── Helper: get balance for current identity ──
  const getBalance = useCallback((symbol: string): number => {
    if (!identityHash) return 0;
    const b = balances.find(b => b.identity_hash === identityHash && b.symbol === symbol);
    return Number(b?.balance) || 0;
  }, [identityHash, balances]);

  const getMyBalances = useCallback((): Web4Balance[] => {
    if (!identityHash) return [];
    return balances.filter(b => b.identity_hash === identityHash && Number(b.balance) > 0);
  }, [identityHash, balances]);

  const getMyOrders = useCallback((): Web4Order[] => {
    if (!identityHash) return [];
    return orders.filter(o => o.identity_hash === identityHash);
  }, [identityHash, orders]);

  const getMyStakes = useCallback((): Web4StakePosition[] => {
    if (!identityHash) return [];
    return stakes.filter(s => s.identity_hash === identityHash);
  }, [identityHash, stakes]);

  return {
    // State (live-synced across all users)
    tokens,
    balances,
    orders,
    recentTransfers,
    stakes,
    loading,
    synced,

    // Mutations (go through Edge Function → DB → Realtime → all clients)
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
    getMyOrders,
    getMyStakes,
    reload: loadAll,
  };
}

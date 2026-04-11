/**
 * Web4 Token Factory — Signature-Chain Token Standards
 * 
 * Web4 equivalents of ERC-20, ERC-721, ERC-1155 — but gasless.
 * Every mint, transfer, approval is an EIP-712 signature.
 * No miners, no gas, no cost. Just cryptographic proof.
 * 
 * Token Standards:
 * - W20: Fungible tokens (like ERC-20) — currencies, stablecoins, governance
 * - W721: Non-fungible tokens (like ERC-721) — unique assets, certificates
 * - W1155: Multi-tokens (like ERC-1155) — gaming items, badges
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, SYSTEM_SIGNER, hashActivity } from "./gasless-text";
import { emitWeb4Change } from "./web4-events";

// ── Types ──

export type TokenStandard = "W20" | "W721" | "W1155";

export interface W20Token {
  tokenId: string;
  standard: "W20";
  name: string;
  symbol: string;
  decimals: number;
  totalSupply: number;
  maxSupply: number | null; // null = unlimited
  creator: string;
  creationSignature: string;
  createdAt: number;
  balances: Record<string, number>;
  allowances: Record<string, Record<string, number>>; // owner → spender → amount
  transferHistory: TokenTransfer[];
  mintable: boolean;
  burnable: boolean;
  pausable: boolean;
  paused: boolean;
}

export interface W721Token {
  tokenId: string;
  standard: "W721";
  name: string;
  symbol: string;
  creator: string;
  creationSignature: string;
  createdAt: number;
  items: W721Item[];
  transferHistory: TokenTransfer[];
}

export interface W721Item {
  itemId: number;
  owner: string;
  metadata: Record<string, string>;
  mintSignature: string;
  mintedAt: number;
}

export interface W1155Token {
  tokenId: string;
  standard: "W1155";
  name: string;
  creator: string;
  creationSignature: string;
  createdAt: number;
  types: W1155Type[];
  balances: Record<string, Record<number, number>>; // owner → typeId → balance
  transferHistory: TokenTransfer[];
}

export interface W1155Type {
  typeId: number;
  name: string;
  maxSupply: number | null;
  totalMinted: number;
  metadata: Record<string, string>;
}

export interface TokenTransfer {
  from: string;
  to: string;
  amount: number;
  itemId?: number; // for W721/W1155
  signature: string;
  timestamp: number;
}

export type AnyToken = W20Token | W721Token | W1155Token;

// ── Storage ──

const TOKENS_KEY = "web4_tokens";

function loadTokens(): AnyToken[] {
  try { 
    const tokens = JSON.parse(localStorage.getItem(TOKENS_KEY) || "[]");
    return deduplicateBTC(tokens);
  } catch { return []; }
}

/**
 * Merge duplicate BTC tokens into one canonical "Bitcoin" BTC token.
 * Consolidates balances, transfer histories, and keeps the original creator.
 */
function deduplicateBTC(tokens: AnyToken[]): AnyToken[] {
  const btcTokens = tokens.filter(t => t.standard === "W20" && (t as W20Token).symbol === "BTC") as W20Token[];
  if (btcTokens.length <= 1) return tokens;

  // Keep the first one as canonical, merge all others into it
  const canonical = btcTokens[0];
  for (let i = 1; i < btcTokens.length; i++) {
    const dup = btcTokens[i];
    // Merge balances
    for (const [addr, bal] of Object.entries(dup.balances)) {
      canonical.balances[addr] = (canonical.balances[addr] || 0) + bal;
    }
    // Merge supply
    canonical.totalSupply += dup.totalSupply;
    // Merge transfer history
    canonical.transferHistory.push(...dup.transferHistory);
    // Keep mintable if any was mintable
    if (dup.mintable) canonical.mintable = true;
    if (dup.burnable) canonical.burnable = true;
  }

  // Remove duplicates, keep only canonical
  const nonBtc = tokens.filter(t => !(t.standard === "W20" && (t as W20Token).symbol === "BTC"));
  nonBtc.push(canonical);
  
  // Save the deduplicated state
  if (btcTokens.length > 1) {
    localStorage.setItem(TOKENS_KEY, JSON.stringify(nonBtc.slice(-100)));
    console.log(`[Web4-Token] Merged ${btcTokens.length} BTC tokens into 1 canonical BTC`);
  }
  
  return nonBtc;
}

function saveTokens(t: AnyToken[], notify = true) {
  localStorage.setItem(TOKENS_KEY, JSON.stringify(t.slice(-100)));
  if (notify) emitWeb4Change({ source: "tokens", entity: "balances" });
}

// ── Token Templates ──

export interface TokenTemplate {
  name: string;
  description: string;
  standard: TokenStandard;
  defaults: Record<string, unknown>;
}

export const TOKEN_TEMPLATES: Record<string, TokenTemplate> = {
  currency: {
    name: "Currency Token",
    description: "Fungible token for payments, staking, or governance. Like ERC-20 but gasless.",
    standard: "W20",
    defaults: { decimals: 18, maxSupply: null, mintable: true, burnable: true, pausable: false },
  },
  stablecoin: {
    name: "Stablecoin",
    description: "Fixed-supply pegged token. 1:1 backed by signature proofs.",
    standard: "W20",
    defaults: { decimals: 6, maxSupply: 1_000_000, mintable: false, burnable: true, pausable: true },
  },
  governance: {
    name: "Governance Token",
    description: "Voting power token. Holders can sign governance proposals.",
    standard: "W20",
    defaults: { decimals: 18, maxSupply: 10_000_000, mintable: true, burnable: false, pausable: false },
  },
  nft_collection: {
    name: "NFT Collection",
    description: "Unique digital assets. Each item has its own signature-proof of ownership.",
    standard: "W721",
    defaults: {},
  },
  certificate: {
    name: "Certificate / Badge",
    description: "Non-transferable proof certificates. Soulbound-style NFTs on signatures.",
    standard: "W721",
    defaults: {},
  },
  game_items: {
    name: "Game Items (Multi-Token)",
    description: "Multiple item types with quantities. Perfect for gaming economies.",
    standard: "W1155",
    defaults: {},
  },
  membership: {
    name: "Membership Pass",
    description: "Multi-tier membership tokens. Different tiers with different quantities.",
    standard: "W1155",
    defaults: {},
  },
};

// ── W20 (Fungible Token) ──

export async function createW20(
  name: string, symbol: string, initialSupply: number, creator: string,
  opts: { decimals?: number; maxSupply?: number | null; mintable?: boolean; burnable?: boolean; pausable?: boolean } = {}
): Promise<{ success: boolean; token?: W20Token; error?: string }> {
  const tokens = loadTokens();
  // Check local duplicates
  if (tokens.find(t => t.standard === "W20" && (t as W20Token).symbol === symbol)) {
    return { success: false, error: `Token symbol ${symbol} already exists` };
  }
  if (tokens.find(t => t.name.toLowerCase() === name.toLowerCase())) {
    return { success: false, error: `Token name "${name}" is already taken` };
  }
  // Check DB for cross-device duplicates
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: dbToken } = await supabase.from("web4_tokens").select("id").eq("symbol", symbol).maybeSingle();
    if (dbToken) return { success: false, error: `Token symbol ${symbol} already exists (global registry)` };
  } catch {}

  const tokenId = ethers.utils.id(`w20:${symbol}:${creator}:${Date.now()}`);
  const data = hashActivity(`web4-token-create:W20:${symbol}:${initialSupply}:${creator}`);
  const result = await storeHash(creator, data);
  if (!result.success) return { success: false, error: result.error };

  const token: W20Token = {
    tokenId, standard: "W20", name, symbol,
    decimals: opts.decimals ?? 18,
    totalSupply: initialSupply,
    maxSupply: opts.maxSupply ?? null,
    creator, creationSignature: result.signature, createdAt: Date.now(),
    balances: { [creator]: initialSupply },
    allowances: {},
    transferHistory: [],
    mintable: opts.mintable ?? true,
    burnable: opts.burnable ?? true,
    pausable: opts.pausable ?? false,
    paused: false,
  };

  tokens.push(token);
  saveTokens(tokens);
  console.log(`[Web4-Token] W20 created: ${name} (${symbol}) supply=${initialSupply}`);
  return { success: true, token };
}

export async function transferW20(
  symbol: string, from: string, to: string, amount: number
): Promise<{ success: boolean; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W20Token;
  if (token.paused) return { success: false, error: "Token is paused" };

  const balance = token.balances[from] || 0;
  if (balance < amount) return { success: false, error: `Insufficient balance: ${balance} < ${amount}` };

  const data = hashActivity(`web4-w20-transfer:${symbol}:${from}:${to}:${amount}:${Date.now()}`);
  const result = await storeHash(from, data);
  if (!result.success) return { success: false, error: result.error };

  token.balances[from] = (token.balances[from] || 0) - amount;
  token.balances[to] = (token.balances[to] || 0) + amount;
  token.transferHistory.push({ from, to, amount, signature: result.signature, timestamp: Date.now() });

  saveTokens(tokens);
  return { success: true };
}

export async function mintW20(
  symbol: string, to: string, amount: number, minter: string
): Promise<{ success: boolean; error?: string }> {
  // USDW4 hard block — cryptographically sealed, no minting ever
  if (symbol === "USDW4") return { success: false, error: "USDW4 is cryptographically sealed — minting permanently disabled" };
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W20Token;
  if (!token.mintable) return { success: false, error: "Token is sealed — minting permanently disabled" };
  if (minter !== token.creator) return { success: false, error: "Only creator can mint" };
  if (token.maxSupply && token.totalSupply + amount > token.maxSupply) {
    return { success: false, error: `Would exceed max supply of ${token.maxSupply}` };
  }

  const data = hashActivity(`web4-w20-mint:${symbol}:${to}:${amount}:${Date.now()}`);
  const result = await storeHash(minter, data);
  if (!result.success) return { success: false, error: result.error };

  token.totalSupply += amount;
  token.balances[to] = (token.balances[to] || 0) + amount;
  token.transferHistory.push({ from: "0x0", to, amount, signature: result.signature, timestamp: Date.now() });

  saveTokens(tokens);
  return { success: true };
}

/** Cryptographically seal a W20 token — permanently disables minting. Irreversible. */
export async function sealW20(
  symbol: string, sealer: string
): Promise<{ success: boolean; sealSignature?: string; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W20Token;
  if (sealer !== token.creator) return { success: false, error: "Only creator can seal" };
  if (!token.mintable) return { success: false, error: "Token is already sealed" };

  const data = hashActivity(`web4-w20-seal:${symbol}:${token.totalSupply}:PERMANENT:${sealer}:${Date.now()}`);
  const result = await storeHash(sealer, data);
  if (!result.success) return { success: false, error: result.error };

  token.mintable = false;
  saveTokens(tokens);
  console.log(`[Web4-Token] 🔒 SEALED: ${symbol} — minting permanently disabled. Final supply: ${token.totalSupply}`);
  return { success: true, sealSignature: result.signature };
}

export async function burnW20(
  symbol: string, from: string, amount: number
): Promise<{ success: boolean; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W20Token;
  if (!token.burnable) return { success: false, error: "Token is not burnable" };
  if ((token.balances[from] || 0) < amount) return { success: false, error: "Insufficient balance" };

  const data = hashActivity(`web4-w20-burn:${symbol}:${from}:${amount}:${Date.now()}`);
  const result = await storeHash(from, data);
  if (!result.success) return { success: false, error: result.error };

  token.totalSupply -= amount;
  token.balances[from] -= amount;
  token.transferHistory.push({ from, to: "0x0 (burned)", amount, signature: result.signature, timestamp: Date.now() });

  saveTokens(tokens);
  return { success: true };
}

// ── W721 (NFT) ──

export async function createW721(
  name: string, symbol: string, creator: string
): Promise<{ success: boolean; token?: W721Token; error?: string }> {
  const tokens = loadTokens();
  if (tokens.find(t => t.standard === "W721" && (t as W721Token).symbol === symbol)) {
    return { success: false, error: `NFT collection ${symbol} already exists` };
  }
  if (tokens.find(t => t.name.toLowerCase() === name.toLowerCase())) {
    return { success: false, error: `Token name "${name}" is already taken` };
  }
  // Check DB for cross-device duplicates
  try {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data: dbToken } = await supabase.from("web4_tokens").select("id").eq("symbol", symbol).maybeSingle();
    if (dbToken) return { success: false, error: `NFT collection ${symbol} already exists (global registry)` };
  } catch {}
  const tokenId = ethers.utils.id(`w721:${symbol}:${creator}:${Date.now()}`);
  const data = hashActivity(`web4-token-create:W721:${symbol}:${creator}`);
  const result = await storeHash(creator, data);
  if (!result.success) return { success: false, error: result.error };

  const token: W721Token = {
    tokenId, standard: "W721", name, symbol, creator,
    creationSignature: result.signature, createdAt: Date.now(),
    items: [], transferHistory: [],
  };
  tokens.push(token);
  saveTokens(tokens);
  return { success: true, token };
}

export async function mintW721(
  symbol: string, to: string, metadata: Record<string, string>, minter: string
): Promise<{ success: boolean; itemId?: number; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W721" && (t as W721Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Collection not found" };
  const token = tokens[idx] as W721Token;
  if (minter !== token.creator) return { success: false, error: "Only creator can mint" };

  const itemId = token.items.length + 1;
  const data = hashActivity(`web4-w721-mint:${symbol}:${itemId}:${to}:${Date.now()}`);
  const result = await storeHash(minter, data);
  if (!result.success) return { success: false, error: result.error };

  token.items.push({ itemId, owner: to, metadata, mintSignature: result.signature, mintedAt: Date.now() });
  token.transferHistory.push({ from: "0x0", to, amount: 1, itemId, signature: result.signature, timestamp: Date.now() });
  saveTokens(tokens);
  return { success: true, itemId };
}

export async function transferW721(
  symbol: string, itemId: number, from: string, to: string
): Promise<{ success: boolean; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W721" && (t as W721Token).symbol === symbol);
  if (idx === -1) return { success: false, error: "Collection not found" };
  const token = tokens[idx] as W721Token;
  const item = token.items.find(i => i.itemId === itemId);
  if (!item) return { success: false, error: "Item not found" };
  if (item.owner !== from) return { success: false, error: "Not the owner" };

  const data = hashActivity(`web4-w721-transfer:${symbol}:${itemId}:${from}:${to}:${Date.now()}`);
  const result = await storeHash(from, data);
  if (!result.success) return { success: false, error: result.error };

  item.owner = to;
  token.transferHistory.push({ from, to, amount: 1, itemId, signature: result.signature, timestamp: Date.now() });
  saveTokens(tokens);
  return { success: true };
}

// ── W1155 (Multi-Token) ──

export async function createW1155(
  name: string, creator: string
): Promise<{ success: boolean; token?: W1155Token; error?: string }> {
  const tokens = loadTokens();
  if (tokens.find(t => t.name.toLowerCase() === name.toLowerCase())) {
    return { success: false, error: `Token name "${name}" is already taken` };
  }
  const tokenId = ethers.utils.id(`w1155:${name}:${creator}:${Date.now()}`);
  const data = hashActivity(`web4-token-create:W1155:${name}:${creator}`);
  const result = await storeHash(creator, data);
  if (!result.success) return { success: false, error: result.error };

  const token: W1155Token = {
    tokenId, standard: "W1155", name, creator,
    creationSignature: result.signature, createdAt: Date.now(),
    types: [], balances: {}, transferHistory: [],
  };
  tokens.push(token);
  saveTokens(tokens);
  return { success: true, token };
}

export async function addW1155Type(
  tokenId: string, typeName: string, maxSupply: number | null, metadata: Record<string, string>, creator: string
): Promise<{ success: boolean; typeId?: number; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.tokenId === tokenId);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W1155Token;
  if (creator !== token.creator) return { success: false, error: "Only creator can add types" };

  const typeId = token.types.length;
  token.types.push({ typeId, name: typeName, maxSupply, totalMinted: 0, metadata });
  saveTokens(tokens);
  return { success: true, typeId };
}

export async function mintW1155(
  tokenId: string, typeId: number, to: string, amount: number, minter: string
): Promise<{ success: boolean; error?: string }> {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.tokenId === tokenId);
  if (idx === -1) return { success: false, error: "Token not found" };
  const token = tokens[idx] as W1155Token;
  if (minter !== token.creator) return { success: false, error: "Only creator can mint" };
  const type = token.types[typeId];
  if (!type) return { success: false, error: "Type not found" };
  if (type.maxSupply && type.totalMinted + amount > type.maxSupply) {
    return { success: false, error: "Would exceed max supply" };
  }

  const data = hashActivity(`web4-w1155-mint:${tokenId}:${typeId}:${to}:${amount}:${Date.now()}`);
  const result = await storeHash(minter, data);
  if (!result.success) return { success: false, error: result.error };

  type.totalMinted += amount;
  if (!token.balances[to]) token.balances[to] = {};
  token.balances[to][typeId] = (token.balances[to][typeId] || 0) + amount;
  token.transferHistory.push({ from: "0x0", to, amount, itemId: typeId, signature: result.signature, timestamp: Date.now() });
  saveTokens(tokens);
  return { success: true };
}

// ── Query API ──

export function getAllTokens(): AnyToken[] { return loadTokens(); }
export function getW20Tokens(): W20Token[] { return loadTokens().filter(t => t.standard === "W20") as W20Token[]; }
export function getW721Tokens(): W721Token[] { return loadTokens().filter(t => t.standard === "W721") as W721Token[]; }
export function getW1155Tokens(): W1155Token[] { return loadTokens().filter(t => t.standard === "W1155") as W1155Token[]; }

export function getTokenBalance(symbol: string, address: string): number {
  const token = loadTokens().find(t => t.standard === "W20" && (t as W20Token).symbol === symbol) as W20Token | undefined;
  return token?.balances[address] || 0;
}

/**
 * Directly update a W20 token balance — used by exchange/pool operations.
 * Fires web4:change immediately so UI updates in real-time.
 */
export function updateTokenBalance(symbol: string, address: string, delta: number, notify = true): boolean {
  const tokens = loadTokens();
  const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === symbol);
  if (idx === -1) return false;
  const token = tokens[idx] as W20Token;
  const current = token.balances[address] || 0;
  const newBal = current + delta;
  if (newBal < 0) return false;
  token.balances[address] = newBal;
  saveTokens(tokens, notify);
  return true;
}

export function updateTokenBalances(
  updates: { symbol: string; address: string; delta: number }[],
  notify = true,
): boolean {
  const tokens = loadTokens();

  for (const update of updates) {
    const idx = tokens.findIndex(t => t.standard === "W20" && (t as W20Token).symbol === update.symbol);
    if (idx === -1) return false;

    const token = tokens[idx] as W20Token;
    const current = token.balances[update.address] || 0;
    const next = current + update.delta;
    if (next < 0) return false;

    token.balances[update.address] = next;
  }

  saveTokens(tokens, notify);
  return true;
}

export function getW721Items(symbol: string, owner: string): W721Item[] {
  const token = loadTokens().find(t => t.standard === "W721" && (t as W721Token).symbol === symbol) as W721Token | undefined;
  return token?.items.filter(i => i.owner === owner) || [];
}

/**
 * Merge all token balances from a source identity into a target identity.
 * Transfers all W20 balances, W721 ownership, and W1155 balances.
 * Used when paired devices consolidate into one unified wallet.
 */
export function mergeWalletBalances(sourceIdentity: string, targetIdentity: string): {
  transferred: { type: string; symbol: string; amount: number }[];
} {
  if (sourceIdentity === targetIdentity) return { transferred: [] };
  
  const tokens = loadTokens();
  const transferred: { type: string; symbol: string; amount: number }[] = [];

  for (const token of tokens) {
    if (token.standard === "W20") {
      const w20 = token as W20Token;
      const sourceBal = w20.balances[sourceIdentity] || 0;
      if (sourceBal > 0) {
        w20.balances[targetIdentity] = (w20.balances[targetIdentity] || 0) + sourceBal;
        delete w20.balances[sourceIdentity];
        w20.transferHistory.push({
          from: sourceIdentity,
          to: targetIdentity,
          amount: sourceBal,
          signature: `wallet-merge-${Date.now()}`,
          timestamp: Date.now(),
        });
        transferred.push({ type: "W20", symbol: w20.symbol, amount: sourceBal });
      }
    } else if (token.standard === "W721") {
      const w721 = token as W721Token;
      let count = 0;
      for (const item of w721.items) {
        if (item.owner === sourceIdentity) {
          item.owner = targetIdentity;
          count++;
        }
      }
      if (count > 0) {
        w721.transferHistory.push({
          from: sourceIdentity,
          to: targetIdentity,
          amount: count,
          signature: `wallet-merge-${Date.now()}`,
          timestamp: Date.now(),
        });
        transferred.push({ type: "W721", symbol: w721.symbol, amount: count });
      }
    } else if (token.standard === "W1155") {
      const w1155 = token as W1155Token;
      const sourceBals = w1155.balances[sourceIdentity];
      if (sourceBals) {
        if (!w1155.balances[targetIdentity]) w1155.balances[targetIdentity] = {};
        let totalMoved = 0;
        for (const [typeId, amount] of Object.entries(sourceBals)) {
          w1155.balances[targetIdentity][Number(typeId)] = 
            (w1155.balances[targetIdentity][Number(typeId)] || 0) + amount;
          totalMoved += amount;
        }
        delete w1155.balances[sourceIdentity];
        if (totalMoved > 0) {
          transferred.push({ type: "W1155", symbol: w1155.name, amount: totalMoved });
        }
      }
    }
  }

  if (transferred.length > 0) {
    saveTokens(tokens);
    console.log(`[WalletMerge] Transferred ${transferred.length} assets from ${sourceIdentity.slice(0, 12)} → ${targetIdentity.slice(0, 12)}`);
  }

  return { transferred };
}

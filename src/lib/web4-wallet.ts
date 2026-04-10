/**
 * Web4 Wallet — Developer Identity & Asset Management
 * 
 * Auto-created wallet tied to the developer identity (SYS1+SYS2).
 * Manages all Web4 assets: tokens, NFTs, domains, contracts.
 * Everything signed via system wallet — zero gas, zero cost.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { ethers } from "ethers";
import { storeHash, hashActivity, getCertificateCount, SYSTEM_SIGNER } from "./gasless-text";
import { getW20Tokens, getW721Tokens, getW1155Tokens, type W20Token, type W721Item } from "./web4-tokens";
import { getRegisteredDomains, getPools, type HashDomain, type SignaturePool } from "./web4-l3";
import { getDeployedContracts, type W4ContractInstance } from "./web4-l2";

// ── Types ──

export interface Web4Wallet {
  walletId: string;
  identity: string; // identity hash from SYS1+SYS2
  createdAt: number;
  creationSignature: string;
  label: string;
  signatureCount: number;
  lastActivity: number;
}

export interface WalletPortfolio {
  wallet: Web4Wallet;
  tokens: { token: W20Token; balance: number }[];
  nfts: { collection: string; symbol: string; items: W721Item[] }[];
  domains: HashDomain[];
  contracts: W4ContractInstance[];
  pools: { pool: SignaturePool; shares: number }[];
  totalSignatures: number;
}

// ── Storage ──

const WALLET_KEY = "web4_wallet";

function loadWallet(): Web4Wallet | null {
  try {
    const raw = localStorage.getItem(WALLET_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveWallet(w: Web4Wallet) {
  localStorage.setItem(WALLET_KEY, JSON.stringify(w));
}

// ── Public API ──

/** Create or retrieve the developer wallet. Auto-created on first visit. */
export async function getOrCreateWallet(identity: string): Promise<{
  success: boolean; wallet?: Web4Wallet; isNew: boolean; error?: string;
}> {
  const existing = loadWallet();
  if (existing && existing.identity === identity) {
    // Update activity
    existing.signatureCount = getCertificateCount();
    existing.lastActivity = Date.now();
    saveWallet(existing);
    return { success: true, wallet: existing, isNew: false };
  }

  // Create new wallet
  const walletId = ethers.utils.id(`web4-wallet:${identity}:${Date.now()}`);
  const data = hashActivity(`web4-wallet-genesis:${walletId}:${identity}`);
  let creationSignature = "";
  try {
    const result = await storeHash(identity, data);
    if (result.success) {
      creationSignature = result.signature;
    }
  } catch {
    // Wallet creation proceeds even if signing fails (CNSA lock pre-genesis)
  }

  const wallet: Web4Wallet = {
    walletId,
    identity,
    createdAt: Date.now(),
    creationSignature: creationSignature || `pending-${Date.now()}`,
    label: `Dev Wallet`,
    signatureCount: getCertificateCount(),
    lastActivity: Date.now(),
  };
  saveWallet(wallet);
  console.log(`[Web4-Wallet] Created: ${walletId.slice(0, 18)}`);
  return { success: true, wallet, isNew: true };
}

/** Get full portfolio for the wallet */
export function getPortfolio(identity: string): WalletPortfolio | null {
  const wallet = loadWallet();
  if (!wallet || wallet.identity !== identity) return null;

  // Gather all assets
  const w20s = getW20Tokens();
  const tokens = w20s
    .map(t => ({ token: t, balance: t.balances[identity] || 0 }))
    .filter(t => t.balance > 0);

  const w721s = getW721Tokens();
  const nfts = w721s
    .map(c => ({
      collection: c.name,
      symbol: c.symbol,
      items: c.items.filter(i => i.owner === identity),
    }))
    .filter(n => n.items.length > 0);

  const domains = getRegisteredDomains().filter(d => d.owner === identity);
  const contracts = getDeployedContracts();
  const allPools = getPools();
  const pools = allPools
    .map(p => {
      const provider = p.providers.find(pr => pr.address === identity);
      return { pool: p, shares: provider?.shares || 0 };
    })
    .filter(p => p.shares > 0);

  wallet.signatureCount = getCertificateCount();
  saveWallet(wallet);

  return {
    wallet,
    tokens,
    nfts,
    domains,
    contracts,
    pools,
    totalSignatures: wallet.signatureCount,
  };
}

/** Check if wallet exists */
export function hasWallet(): boolean {
  return !!loadWallet();
}

/** Get wallet without creating */
export function getWallet(): Web4Wallet | null {
  return loadWallet();
}

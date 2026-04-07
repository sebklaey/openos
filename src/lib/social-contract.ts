/**
 * On-Chain Social Feed — Text Storage via Contract Calldata
 * Contract: 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C on Base Mainnet
 *
 * The contract has a simple mapping(address => uint256) with:
 *   - 0x53363c5e(uint256) — stores hash, emits event
 *   - 0x38266b22(address) — reads mapping
 *
 * Strategy: Store post content as extra calldata bytes appended after the
 * standard function call. The EVM ignores extra bytes, but they are permanently
 * stored on-chain in the transaction input data.
 *
 * Event signature: 0x4603ecc070b65da1472bfa9b8a6c2e7d3b2a96a92140bd262bfb10fa59e40b89
 */
import { ethers } from "ethers";

export const SOCIAL_CONTRACT = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";
const STORE_SELECTOR = "0x53363c5e";
const EVENT_SIG = "0x4603ecc070b65da1472bfa9b8a6c2e7d3b2a96a92140bd262bfb10fa59e40b89";

const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _provider: ethers.providers.JsonRpcProvider | null = null;
let _providerIdx = 0;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
  }
  return _provider;
}

function rotateProvider() {
  _providerIdx = (_providerIdx + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIdx]);
}

function getSystemWallet(): ethers.Wallet {
  return new ethers.Wallet(SYSTEM_KEY, getProvider());
}

// ── Post data structure ──

export interface OnChainPost {
  id: string;          // tx hash
  author: string;      // human display ID
  authorAddress: string;
  handle: string;
  content: string;
  timestamp: number;
  humanScore: number;
  txHash: string;
  blockNumber: number;
  contentHash: string;
}

interface PostPayload {
  a: string;  // author display id
  h: string;  // handle
  c: string;  // content text
  t: number;  // timestamp
  w: string;  // wallet address
  s: number;  // human score (0-100)
}

// ── Write: Post to chain ──

export async function publishPost(
  authorDisplayId: string,
  authorWalletAddress: string,
  content: string,
  humanScore: number
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const payload: PostPayload = {
      a: authorDisplayId,
      h: `@${authorDisplayId.slice(2, 8).toLowerCase()}`,
      c: content,
      t: Math.floor(Date.now() / 1000),
      w: authorWalletAddress,
      s: Math.round(humanScore * 100),
    };

    const jsonBytes = ethers.utils.toUtf8Bytes(JSON.stringify(payload));
    const contentHash = ethers.utils.keccak256(jsonBytes);

    // Build calldata: selector + uint256(contentHash) + raw JSON bytes
    const uint256Param = ethers.utils.hexZeroPad(contentHash, 32);
    const calldata = STORE_SELECTOR + uint256Param.slice(2) + ethers.utils.hexlify(jsonBytes).slice(2);

    const wallet = getSystemWallet();
    const tx = await wallet.sendTransaction({
      to: SOCIAL_CONTRACT,
      data: calldata,
      gasLimit: 80000 + jsonBytes.length * 16, // 16 gas per calldata byte
      gasPrice: ethers.utils.parseUnits("0.005", "gwei"),
    });

    console.log("[Social] Post TX sent:", tx.hash);
    const receipt = await tx.wait();

    if (receipt.status === 0) {
      return { success: false, error: "Transaction reverted" };
    }

    return { success: true, txHash: receipt.transactionHash };
  } catch (err: any) {
    console.error("[Social] Post failed:", err);
    // Retry with rotated provider
    try {
      rotateProvider();
      return await publishPost(authorDisplayId, authorWalletAddress, content, humanScore);
    } catch (retryErr: any) {
      return { success: false, error: retryErr.reason || retryErr.message || "Post failed" };
    }
  }
}

// ── Read: Fetch all posts from chain events ──

// ── Persistent cache via localStorage ──

const CACHE_KEY = "openos_social_posts";
const CACHE_BLOCK_KEY = "openos_social_lastblock";

function loadCachedPosts(): OnChainPost[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveCachedPosts(posts: OnChainPost[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(posts));
  } catch {}
}

function loadLastBlock(): number {
  try {
    const v = localStorage.getItem(CACHE_BLOCK_KEY);
    return v ? parseInt(v, 10) : 0;
  } catch { return 0; }
}

function saveLastBlock(block: number) {
  try {
    localStorage.setItem(CACHE_BLOCK_KEY, String(block));
  } catch {}
}

let _postCache: OnChainPost[] = loadCachedPosts();
let _lastBlock = loadLastBlock();

export async function fetchPosts(maxPosts = 50): Promise<OnChainPost[]> {
  try {
    const provider = getProvider();
    const currentBlock = await provider.getBlockNumber();

    const fromBlock = _lastBlock > 0
      ? _lastBlock + 1
      : Math.max(0, currentBlock - 2000); // ~7 min on Base, within RPC limits

    if (fromBlock > currentBlock) {
      return _postCache;
    }

    const logs = await provider.getLogs({
      address: SOCIAL_CONTRACT,
      topics: [EVENT_SIG],
      fromBlock,
      toBlock: currentBlock,
    });

    const newPosts: OnChainPost[] = [];

    for (const log of logs) {
      try {
        const tx = await provider.getTransaction(log.transactionHash);
        if (!tx || !tx.data || tx.data.length <= 70) continue;

        const extraData = "0x" + tx.data.slice(70);
        const jsonStr = ethers.utils.toUtf8String(extraData);
        const payload: PostPayload = JSON.parse(jsonStr);

        const block = await provider.getBlock(log.blockNumber);

        newPosts.push({
          id: log.transactionHash,
          author: payload.a,
          authorAddress: payload.w,
          handle: payload.h,
          content: payload.c,
          timestamp: payload.t || block.timestamp,
          humanScore: (payload.s || 0) / 100,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
          contentHash: log.topics[1] || ethers.utils.keccak256(extraData),
        });
      } catch (decodeErr) {
        console.warn("[Social] Skip malformed post:", log.transactionHash, decodeErr);
      }
    }

    _lastBlock = currentBlock;
    saveLastBlock(_lastBlock);

    const existing = new Set(_postCache.map(p => p.id));
    for (const p of newPosts) {
      if (!existing.has(p.id)) {
        _postCache.push(p);
      }
    }

    _postCache.sort((a, b) => b.timestamp - a.timestamp);

    if (_postCache.length > maxPosts) {
      _postCache = _postCache.slice(0, maxPosts);
    }

    saveCachedPosts(_postCache);

    return _postCache;
  } catch (err) {
    console.warn("[Social] Fetch posts failed:", err);
    rotateProvider();
    return _postCache;
  }
}

/**
 * Add a post directly to local cache (optimistic insert)
 */
export function addOptimisticPost(post: OnChainPost) {
  _postCache = [post, ..._postCache];
  saveCachedPosts(_postCache);
}

/**
 * Force refresh: clear cache and re-fetch
 */
export function clearPostCache() {
  _postCache = [];
  _lastBlock = 0;
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_BLOCK_KEY);
  } catch {}
}

/**
 * Get relative time string
 */
export function timeAgo(timestamp: number): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;
  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  return `${Math.floor(diff / 86400)}d`;
}

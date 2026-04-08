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
import { recordTransaction } from "./hash-chain";
import { sha512, hmacSha512, cnsaSign, type CnsaSignature } from "./cnsa-crypto";

export const SOCIAL_CONTRACT = "0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C";
const STORE_SELECTOR = "0x53363c5e";
const EVENT_SIG = "0x4603ecc070b65da1472bfa9b8a6c2e7d3b2a96a92140bd262bfb10fa59e40b89";

const SYSTEM_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";
const CNSA_SIGNING_KEY = "cnsa2.0-social-post-signing";
let _cnsaKeyIndex = 0;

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
  cnsaSignature?: CnsaSignature;  // CNSA 2.0 post-quantum signature
  sha512Hash?: string;             // SHA-512 integrity hash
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
): Promise<{ success: boolean; txHash?: string; cnsaSignature?: CnsaSignature; error?: string }> {
  try {
    const payload: PostPayload = {
      a: authorDisplayId,
      h: `@${authorDisplayId.slice(2, 8).toLowerCase()}`,
      c: content,
      t: Math.floor(Date.now() / 1000),
      w: authorWalletAddress,
      s: Math.round(humanScore * 100),
    };

    const jsonStr = JSON.stringify(payload);
    const jsonBytes = ethers.utils.toUtf8Bytes(jsonStr);
    const contentHash = ethers.utils.keccak256(jsonBytes);

    // CNSA 2.0: Sign post with hash-based quantum-resistant signature
    const cnsaSig = await cnsaSign(jsonStr, CNSA_SIGNING_KEY, _cnsaKeyIndex++);
    const sha512Hash = await sha512(jsonStr);
    console.log(`[Social] CNSA 2.0 signed post: SHA-512=${sha512Hash.slice(0, 18)}… keyIdx=${cnsaSig.keyIndex}`);

    // Build calldata: selector + uint256(contentHash) + raw JSON bytes
    const uint256Param = ethers.utils.hexZeroPad(contentHash, 32);
    const calldata = STORE_SELECTOR + uint256Param.slice(2) + ethers.utils.hexlify(jsonBytes).slice(2);

    const wallet = getSystemWallet();
    const nonce = await wallet.getTransactionCount("pending");
    const tx = await wallet.sendTransaction({
      to: SOCIAL_CONTRACT,
      data: calldata,
      gasLimit: 80000 + jsonBytes.length * 16,
      maxFeePerGas: ethers.utils.parseUnits("0.01", "gwei"),
      maxPriorityFeePerGas: 0,
      nonce,
      type: 2,
    });

    console.log("[Social] Post TX sent:", tx.hash);
    const receipt = await tx.wait();

    if (receipt.status === 0) {
      return { success: false, error: "Transaction reverted" };
    }

    // Record in HASH Chain
    await recordTransaction(
      receipt.transactionHash,
      "post",
      authorWalletAddress,
      SOCIAL_CONTRACT,
      `author=${authorDisplayId}|contentHash=${contentHash}|sha512=${sha512Hash.slice(0, 18)}`
    );

    return { success: true, txHash: receipt.transactionHash, cnsaSignature: cnsaSig };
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
const CACHE_BLOCK_KEY = "openos_social_lastblock"; // legacy key
const SYNC_STATE_KEY = "openos_social_sync_state_v2";
const INPUT_DATA_OFFSET = 74;
const LOG_CHUNK_SIZE = 50_000;
const MIN_LOG_CHUNK_SIZE = 2_000;

interface SocialSyncState {
  deploymentBlock: number | null;
  historyComplete: boolean;
  lastSyncedBlock: number;
}

function createInitialSyncState(): SocialSyncState {
  return {
    deploymentBlock: null,
    historyComplete: false,
    lastSyncedBlock: 0,
  };
}

function loadCachedPosts(): OnChainPost[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveCachedPosts(posts: OnChainPost[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(posts));
  } catch {}
}

function loadSyncState(): SocialSyncState {
  try {
    const raw = localStorage.getItem(SYNC_STATE_KEY);
    if (!raw) return createInitialSyncState();

    const parsed = JSON.parse(raw) as Partial<SocialSyncState>;
    return {
      deploymentBlock: typeof parsed.deploymentBlock === "number" ? parsed.deploymentBlock : null,
      historyComplete: parsed.historyComplete === true,
      lastSyncedBlock: typeof parsed.lastSyncedBlock === "number" ? parsed.lastSyncedBlock : 0,
    };
  } catch {
    return createInitialSyncState();
  }
}

function saveSyncState(state: SocialSyncState) {
  try {
    localStorage.setItem(SYNC_STATE_KEY, JSON.stringify(state));
  } catch {}
}

function sortPosts(posts: OnChainPost[]): OnChainPost[] {
  return posts.sort((a, b) => b.timestamp - a.timestamp || b.blockNumber - a.blockNumber);
}

function getCachedPosts(maxPosts?: number): OnChainPost[] {
  const sortedPosts = sortPosts([..._postCache]);
  return typeof maxPosts === "number" ? sortedPosts.slice(0, maxPosts) : sortedPosts;
}

function upsertPosts(posts: OnChainPost[]) {
  const postMap = new Map<string, OnChainPost>();

  for (const cachedPost of _postCache) {
    postMap.set(cachedPost.id, cachedPost);
  }

  for (const post of posts) {
    const existingPost = postMap.get(post.id);
    if (!existingPost || existingPost.blockNumber === 0 || post.blockNumber >= existingPost.blockNumber) {
      postMap.set(post.id, post);
    }
  }

  _postCache = sortPosts(Array.from(postMap.values()));
  saveCachedPosts(_postCache);
}

let _postCache: OnChainPost[] = sortPosts(loadCachedPosts());
let _syncState = loadSyncState();

async function discoverDeploymentBlock(
  provider: ethers.providers.JsonRpcProvider,
  latestBlock: number
): Promise<number> {
  if (typeof _syncState.deploymentBlock === "number") {
    return _syncState.deploymentBlock;
  }

  let low = 0;
  let high = latestBlock;
  let deploymentBlock = latestBlock;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const code = await provider.getCode(SOCIAL_CONTRACT, mid);

    if (code && code !== "0x") {
      deploymentBlock = mid;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  _syncState = { ..._syncState, deploymentBlock };
  saveSyncState(_syncState);
  return deploymentBlock;
}

async function decodeLogsToPosts(
  provider: ethers.providers.JsonRpcProvider,
  logs: ethers.providers.Log[]
): Promise<OnChainPost[]> {
  const txRequests = new Map<string, Promise<ethers.providers.TransactionResponse | null>>();
  const blockRequests = new Map<number, Promise<ethers.providers.Block>>();

  const decodedPosts = await Promise.all(
    logs.map(async (log) => {
      try {
        if (!txRequests.has(log.transactionHash)) {
          txRequests.set(log.transactionHash, provider.getTransaction(log.transactionHash));
        }
        if (!blockRequests.has(log.blockNumber)) {
          blockRequests.set(log.blockNumber, provider.getBlock(log.blockNumber));
        }

        const [tx, block] = await Promise.all([
          txRequests.get(log.transactionHash)!,
          blockRequests.get(log.blockNumber)!,
        ]);

        if (!tx?.data || tx.data.length <= INPUT_DATA_OFFSET) {
          return null;
        }

        const extraData = `0x${tx.data.slice(INPUT_DATA_OFFSET)}`;
        const jsonStr = ethers.utils.toUtf8String(extraData);
        const payload = JSON.parse(jsonStr) as PostPayload;

        return {
          id: log.transactionHash,
          author: payload.a,
          authorAddress: payload.w,
          handle: payload.h,
          content: payload.c,
          timestamp: payload.t || block.timestamp,
          humanScore: (payload.s || 0) / 100,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
          contentHash: log.topics[1] ?? ethers.utils.keccak256(ethers.utils.toUtf8Bytes(jsonStr)),
        };
      } catch (decodeErr) {
        console.warn("[Social] Skip malformed post:", log.transactionHash, decodeErr);
        return null;
      }
    })
  );

  return decodedPosts.filter((post): post is OnChainPost => post !== null);
}

async function syncPostsRange(
  provider: ethers.providers.JsonRpcProvider,
  fromBlock: number,
  toBlock: number
): Promise<void> {
  if (fromBlock > toBlock) return;

  let cursor = fromBlock;
  let chunkSize = LOG_CHUNK_SIZE;

  while (cursor <= toBlock) {
    const chunkEnd = Math.min(cursor + chunkSize - 1, toBlock);

    try {
      const logs = await provider.getLogs({
        address: SOCIAL_CONTRACT,
        topics: [EVENT_SIG],
        fromBlock: cursor,
        toBlock: chunkEnd,
      });

      const decodedPosts = await decodeLogsToPosts(provider, logs);
      upsertPosts(decodedPosts);

      _syncState = { ..._syncState, lastSyncedBlock: chunkEnd };
      saveSyncState(_syncState);
      cursor = chunkEnd + 1;
    } catch (err) {
      if (chunkSize <= MIN_LOG_CHUNK_SIZE) {
        throw err;
      }
      chunkSize = Math.max(MIN_LOG_CHUNK_SIZE, Math.floor(chunkSize / 2));
    }
  }
}

export async function fetchPosts(maxPosts?: number): Promise<OnChainPost[]> {
  try {
    const provider = getProvider();
    const currentBlock = await provider.getBlockNumber();

    if (!_syncState.historyComplete) {
      const deploymentBlock = await discoverDeploymentBlock(provider, currentBlock);
      const historyStartBlock = _syncState.lastSyncedBlock > 0
        ? Math.max(deploymentBlock, _syncState.lastSyncedBlock + 1)
        : deploymentBlock;

      await syncPostsRange(provider, historyStartBlock, currentBlock);

      _syncState = {
        ..._syncState,
        deploymentBlock,
        historyComplete: true,
        lastSyncedBlock: currentBlock,
      };
      saveSyncState(_syncState);

      return getCachedPosts(maxPosts);
    }

    const fromBlock = _syncState.lastSyncedBlock + 1;
    if (fromBlock <= currentBlock) {
      await syncPostsRange(provider, fromBlock, currentBlock);
      _syncState = { ..._syncState, lastSyncedBlock: currentBlock };
      saveSyncState(_syncState);
    }

    return getCachedPosts(maxPosts);
  } catch (err) {
    console.warn("[Social] Fetch posts failed:", err);
    rotateProvider();
    return getCachedPosts(maxPosts);
  }
}

/**
 * Add a post directly to local cache (optimistic insert)
 */
export function addOptimisticPost(post: OnChainPost) {
  upsertPosts([post]);
}

/**
 * Force refresh: clear cache and re-fetch
 */
export function clearPostCache() {
  _postCache = [];
  _syncState = createInitialSyncState();
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(CACHE_BLOCK_KEY);
    localStorage.removeItem(SYNC_STATE_KEY);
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

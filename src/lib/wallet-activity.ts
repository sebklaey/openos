/**
 * Wallet Activity — fetch on-chain transaction history for a user from the mining contract.
 */
import { ethers } from "ethers";
import { MINING_CONTRACT_ADDRESS } from "./mining-contract";

const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _provider: ethers.providers.JsonRpcProvider | null = null;
let _idx = 0;

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_idx]);
  return _provider;
}

function rotateProvider() {
  _idx = (_idx + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_idx]);
}

export interface WalletTransaction {
  txHash: string;
  type: "mint" | "send" | "receive" | "unknown";
  amount: string;
  counterparty: string;
  timestamp: number;
  blockNumber: number;
}

/**
 * Fetch recent transactions for a user from the mining contract.
 * Scans the last ~50k blocks (~1 day on Base) for any tx involving the user.
 */
export async function getUserActivity(
  userAddress: string,
  maxBlocks: number = 50000
): Promise<WalletTransaction[]> {
  const provider = getProvider();
  const userLower = userAddress.toLowerCase();
  const userPadded = ethers.utils.hexZeroPad(userAddress, 32).toLowerCase();

  try {
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - maxBlocks);

    // Fetch all logs from the mining contract in range
    let logs: ethers.providers.Log[] = [];
    const chunkSize = 10000;

    for (let start = fromBlock; start <= currentBlock; start += chunkSize) {
      const end = Math.min(start + chunkSize - 1, currentBlock);
      try {
        const chunk = await provider.getLogs({
          address: MINING_CONTRACT_ADDRESS,
          fromBlock: start,
          toBlock: end,
        });
        logs = logs.concat(chunk);
      } catch {
        // RPC limit — try smaller chunk
        try {
          const half = Math.floor((start + end) / 2);
          const c1 = await provider.getLogs({ address: MINING_CONTRACT_ADDRESS, fromBlock: start, toBlock: half });
          const c2 = await provider.getLogs({ address: MINING_CONTRACT_ADDRESS, fromBlock: half + 1, toBlock: end });
          logs = logs.concat(c1, c2);
        } catch {
          // skip chunk
        }
      }
    }

    // Filter logs that involve this user (in any topic)
    const userLogs = logs.filter(log =>
      log.topics.some(t => t.toLowerCase().includes(userLower.slice(2))) ||
      log.data.toLowerCase().includes(userLower.slice(2))
    );

    // Parse into transactions
    const txs: WalletTransaction[] = [];
    const seen = new Set<string>();

    for (const log of userLogs) {
      const key = `${log.transactionHash}-${log.logIndex}`;
      if (seen.has(key)) continue;
      seen.add(key);

      // Try to decode the log
      let type: WalletTransaction["type"] = "unknown";
      let amount = "0";
      let counterparty = "";

      // Check topics for known patterns
      const topics = log.topics;

      if (topics.length >= 3) {
        const from = "0x" + (topics[1]?.slice(26) || "");
        const to = "0x" + (topics[2]?.slice(26) || "");

        if (from.toLowerCase() === ethers.constants.AddressZero.toLowerCase() && to.toLowerCase() === userLower) {
          type = "mint";
          counterparty = "Mining Reward";
        } else if (from.toLowerCase() === userLower) {
          type = "send";
          counterparty = to;
        } else if (to.toLowerCase() === userLower) {
          type = "receive";
          counterparty = from;
        }

        // Try to parse amount from data
        try {
          if (log.data && log.data !== "0x" && log.data.length >= 66) {
            amount = ethers.utils.formatEther(ethers.BigNumber.from(log.data.slice(0, 66)));
          }
        } catch {}
      }

      txs.push({
        txHash: log.transactionHash,
        type,
        amount,
        counterparty,
        timestamp: 0, // filled below
        blockNumber: log.blockNumber,
      });
    }

    // Fetch timestamps for unique blocks (batch)
    const uniqueBlocks = [...new Set(txs.map(t => t.blockNumber))].slice(0, 20);
    const blockTimes: Record<number, number> = {};

    await Promise.all(
      uniqueBlocks.map(async (bn) => {
        try {
          const block = await provider.getBlock(bn);
          blockTimes[bn] = block.timestamp;
        } catch {}
      })
    );

    for (const tx of txs) {
      tx.timestamp = blockTimes[tx.blockNumber] || 0;
    }

    // Sort newest first
    txs.sort((a, b) => b.blockNumber - a.blockNumber);

    return txs.slice(0, 50); // max 50 entries
  } catch (err) {
    console.warn("[Activity] Failed to fetch:", err);
    // Try with rotated provider
    rotateProvider();
    return [];
  }
}

export function shortenAddress(addr: string): string {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function formatTimestamp(ts: number): string {
  if (!ts) return "—";
  const now = Math.floor(Date.now() / 1000);
  const diff = now - ts;
  if (diff < 60) return "gerade eben";
  if (diff < 3600) return `vor ${Math.floor(diff / 60)}m`;
  if (diff < 86400) return `vor ${Math.floor(diff / 3600)}h`;
  return `vor ${Math.floor(diff / 86400)}d`;
}

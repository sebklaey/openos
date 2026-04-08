/**
 * Web4SovereignOS Mining Contract — Gasless Local Mode
 * Contract: 0xBa19d16913fe5162B07829F15C7bd3424524Bc9A on Base Mainnet
 * 
 * READ operations still query the blockchain (free, no gas needed).
 * WRITE operations (mint, transfer) are hashed locally — no transactions sent.
 * The system wallet can be completely empty.
 */
import { ethers } from "ethers";
import { recordTransaction } from "./hash-chain";

export const MINING_CONTRACT_ADDRESS = "0xBa19d16913fe5162B07829F15C7bd3424524Bc9A";

const SYSTEM_AUTHORITY_KEY = "591ecc89c8b111ef7a2629e43a77e0082724da5f75c0338b85a6d3760e12e64d";

const MINING_ABI = [
  "function registry(address) view returns (bytes32 edna, uint256 balance, uint256 lastUpdate, bool registered)",
  "function systemMint(address _user, uint256 _duration, bytes32 _edna) external",
  "function systemTransfer(address _from, address _to, uint256 _amount) external",
  "function SYSTEM_WALLET() view returns (address)",
  "function GENESIS_EPOCH() view returns (uint256)",
  "function YEAR_DURATION() view returns (uint256)",
  "function MONTH_DURATION() view returns (uint256)",
];

const SELECTORS = {
  calculateReward: "0x73101361",
  systemTransfer: "0xaf3ac6c7",
};

const RPC_URLS = [
  "https://base.publicnode.com",
  "https://mainnet.base.org",
  "https://base.meowrpc.com",
];

let _providerIndex = 0;
let _provider: ethers.providers.JsonRpcProvider | null = null;
let _readContract: ethers.Contract | null = null;
let _writeContract: ethers.Contract | null = null;

// Local balance tracking
const LOCAL_BALANCE_KEY = "openos_local_balances";
const LOCAL_TX_KEY = "openos_local_txs";

function getProvider(): ethers.providers.JsonRpcProvider {
  if (!_provider) {
    _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  }
  return _provider;
}

function rotateProvider(): void {
  _providerIndex = (_providerIndex + 1) % RPC_URLS.length;
  _provider = new ethers.providers.JsonRpcProvider(RPC_URLS[_providerIndex]);
  _readContract = null;
  _writeContract = null;
}

function getReadContract(): ethers.Contract {
  if (!_readContract) {
    _readContract = new ethers.Contract(MINING_CONTRACT_ADDRESS, MINING_ABI, getProvider());
  }
  return _readContract;
}

function getWriteContract(): ethers.Contract {
  if (!_writeContract) {
    const signer = new ethers.Wallet(SYSTEM_AUTHORITY_KEY, getProvider());
    _writeContract = new ethers.Contract(MINING_CONTRACT_ADDRESS, MINING_ABI, signer);
  }
  return _writeContract;
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); }
  catch { rotateProvider(); return await fn(); }
}

// ── Local balance helpers ──

function getLocalBalances(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LOCAL_BALANCE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveLocalBalances(balances: Record<string, number>) {
  try { localStorage.setItem(LOCAL_BALANCE_KEY, JSON.stringify(balances)); } catch {}
}

function addLocalBalance(address: string, amount: number) {
  const balances = getLocalBalances();
  const key = address.toLowerCase();
  balances[key] = (balances[key] || 0) + amount;
  saveLocalBalances(balances);
}

function saveLocalTx(tx: { id: string; type: string; from: string; to: string; amount: string; timestamp: number }) {
  try {
    const raw = localStorage.getItem(LOCAL_TX_KEY);
    const txs = raw ? JSON.parse(raw) : [];
    txs.push(tx);
    if (txs.length > 200) txs.splice(0, txs.length - 200);
    localStorage.setItem(LOCAL_TX_KEY, JSON.stringify(txs));
  } catch {}
}

// ── Public API ──

export function deriveUserWallet(deviceHash: string): { address: string; wallet: ethers.Wallet } {
  const privateKey = ethers.utils.keccak256(
    ethers.utils.solidityPack(["string", "bytes32"], ["e-me-wallet-v1", deviceHash])
  );
  const wallet = new ethers.Wallet(privateKey);
  return { address: wallet.address, wallet };
}

/**
 * Read the user's E-ME balance from the on-chain registry + local additions.
 */
export async function getOnChainBalance(userAddress: string): Promise<string> {
  let onChainBalance = 0;
  try {
    const result = await withRetry(async () => {
      const contract = getReadContract();
      const data = await contract.registry(userAddress);
      return parseFloat(ethers.utils.formatEther(data.balance));
    });
    onChainBalance = result;
  } catch {}
  
  const localBalances = getLocalBalances();
  const localBalance = localBalances[userAddress.toLowerCase()] || 0;
  
  return (onChainBalance + localBalance).toFixed(6);
}

export async function getMiningIdentityData(userAddress: string): Promise<{
  edna: string; balance: string; lastUpdate: number; registered: boolean;
} | null> {
  return withRetry(async () => {
    const contract = getReadContract();
    const data = await contract.registry(userAddress);
    const localBalances = getLocalBalances();
    const localBalance = localBalances[userAddress.toLowerCase()] || 0;
    const totalBalance = parseFloat(ethers.utils.formatEther(data.balance)) + localBalance;
    return {
      edna: data.edna,
      balance: totalBalance.toFixed(6),
      lastUpdate: data.lastUpdate.toNumber(),
      registered: data.registered,
    };
  }).catch((err) => {
    console.warn("[Mining] Identity data read failed:", err);
    return null;
  });
}

export async function getSatoshiMonth(): Promise<{ name: string; index: number } | null> {
  return withRetry(async () => {
    const contract = getReadContract();
    const [genesis, monthDuration] = await Promise.all([
      contract.GENESIS_EPOCH(),
      contract.MONTH_DURATION(),
    ]);
    const now = Math.floor(Date.now() / 1000);
    const elapsed = now - genesis.toNumber();
    const monthIndex = Math.floor(elapsed / monthDuration.toNumber());
    const SATOSHI_MONTHS = [
      "Genesis", "Cypherpunk", "Hashrate", "Blocktime",
      "Nonce", "Merkle", "Consensus", "Halving",
      "Difficulty", "Mempool", "Lightning", "Satoshi",
    ];
    return { name: SATOSHI_MONTHS[monthIndex % SATOSHI_MONTHS.length], index: monthIndex };
  }).catch((err) => {
    console.warn("[Mining] Satoshi month read failed:", err);
    return null;
  });
}

export async function calculateReward(userAddress: string, durationSeconds: number): Promise<string> {
  return withRetry(async () => {
    const provider = getProvider();
    const addressPadded = ethers.utils.hexZeroPad(userAddress, 32);
    const durationHex = ethers.utils.hexZeroPad(ethers.BigNumber.from(durationSeconds).toHexString(), 32);
    const result = await provider.call({
      to: MINING_CONTRACT_ADDRESS,
      data: SELECTORS.calculateReward + addressPadded.slice(2) + durationHex.slice(2),
    });
    return ethers.utils.formatEther(ethers.BigNumber.from(result));
  }).catch((err) => {
    console.warn("[Mining] Reward calc failed:", err);
    return "0";
  });
}

export async function getCurrentPrice(): Promise<string> {
  try {
    const reward = await calculateReward(ethers.constants.AddressZero, 86400);
    const rewardNum = parseFloat(reward) || 1;
    const priceEth = 0.0001 / rewardNum;
    return priceEth.toFixed(12);
  } catch { return "0.000000001"; }
}

/**
 * Crystallize session — stores hash locally, adds reward to local balance.
 * No blockchain transaction sent.
 */
export async function crystallizeSession(
  userAddress: string,
  ednaHash: string,
  _interactionScore: number,
  sessionDurationMs: number
): Promise<{ success: boolean; txHash?: string; reward?: string; error?: string }> {
  try {
    const durationSec = Math.max(60, Math.floor(sessionDurationMs / 1000));
    const estimatedReward = await calculateReward(userAddress, durationSec);

    // Create local hash as pseudo-txHash
    const localTxHash = ethers.utils.keccak256(
      ethers.utils.solidityPack(
        ["address", "uint256", "bytes32", "uint256"],
        [userAddress, durationSec, ednaHash, Date.now()]
      )
    );

    // Add reward to local balance
    const rewardNum = parseFloat(estimatedReward) || 0;
    if (rewardNum > 0) {
      addLocalBalance(userAddress, rewardNum);
    }

    // Save local TX record
    saveLocalTx({
      id: localTxHash,
      type: "mint",
      from: "system",
      to: userAddress,
      amount: estimatedReward,
      timestamp: Date.now(),
    });

    // Record in HASH Chain (local)
    await recordTransaction(
      localTxHash,
      "mint",
      getSystemWalletAddress(),
      userAddress,
      `duration=${durationSec}s|edna=${ednaHash}|reward=${estimatedReward}`
    );

    console.log(`[Mining] Crystallized locally: ${localTxHash.slice(0, 18)}… reward=${estimatedReward}`);
    return { success: true, txHash: localTxHash, reward: estimatedReward };
  } catch (err: any) {
    console.error("[Mining] Crystallize failed:", err);
    return { success: false, error: err.message || "Crystallization failed" };
  }
}

/**
 * Transfer tokens locally — adjusts local balances, no blockchain TX.
 */
export async function systemTransfer(
  from: string,
  to: string,
  amount: ethers.BigNumberish
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  try {
    const amountStr = ethers.utils.formatEther(amount);
    const amountNum = parseFloat(amountStr);

    const localTxHash = ethers.utils.keccak256(
      ethers.utils.solidityPack(
        ["address", "address", "uint256", "uint256"],
        [from, to, amount, Date.now()]
      )
    );

    // Deduct from sender, add to receiver (local)
    addLocalBalance(from, -amountNum);
    addLocalBalance(to, amountNum);

    saveLocalTx({
      id: localTxHash,
      type: "transfer",
      from,
      to,
      amount: amountStr,
      timestamp: Date.now(),
    });

    await recordTransaction(localTxHash, "transfer", from, to, `amount=${amountStr}`);

    console.log(`[Mining] Transfer stored locally: ${localTxHash.slice(0, 18)}…`);
    return { success: true, txHash: localTxHash };
  } catch (err: any) {
    console.error("[Mining] Transfer failed:", err);
    return { success: false, error: err.message || "Transfer failed" };
  }
}

export function getSystemWalletAddress(): string {
  const wallet = new ethers.Wallet(SYSTEM_AUTHORITY_KEY);
  return wallet.address;
}

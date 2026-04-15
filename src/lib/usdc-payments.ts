/**
 * USDC Payment System — Base Chain
 * 
 * Users pay USDC on Base to the treasury address.
 * Edge function verifies the on-chain transaction and credits API balance.
 */

export const TREASURY_ADDRESS = "0x26F8A80f3292ea2E693cBBE20610c8fe33cB4481";
export const USDC_CONTRACT = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"; // USDC on Base
export const BASE_CHAIN_ID = 8453;
export const BASE_RPC = "https://mainnet.base.org";

// ERC-20 transfer function signature
const TRANSFER_ABI = "0xa9059cbb";

export interface PaymentTier {
  id: string;
  name: string;
  calls: string;
  priceUSDC: number;
  note: string;
}

export const PAYMENT_TIERS: PaymentTier[] = [
  { id: "free", name: "Free", calls: "0 – 1,000", priceUSDC: 0, note: "Perfect for testing & getting started" },
  { id: "starter", name: "Starter API", calls: "Up to 10,000", priceUSDC: 99, note: "Starter API" },
  { id: "business", name: "Business API", calls: "Up to 100,000", priceUSDC: 799, note: "Business API" },
  { id: "enterprise_growth", name: "Enterprise Growth", calls: "Up to 1,000,000", priceUSDC: 3999, note: "Enterprise Growth" },
  { id: "enterprise_scale", name: "Enterprise Scale", calls: "Up to 10,000,000", priceUSDC: 15999, note: "Enterprise Scale" },
  { id: "enterprise_unlimited", name: "Enterprise Unlimited", calls: "Unlimited", priceUSDC: 79999, note: "Enterprise Unlimited · Dedicated cluster" },
];

/**
 * Encode ERC-20 transfer(address, uint256) calldata
 */
export function encodeTransferData(to: string, amountUSDC: number): string {
  // USDC has 6 decimals
  const amountRaw = BigInt(amountUSDC) * BigInt(1_000_000);
  const toAddr = to.toLowerCase().replace("0x", "").padStart(64, "0");
  const amountHex = amountRaw.toString(16).padStart(64, "0");
  return TRANSFER_ABI + toAddr + amountHex;
}

/**
 * Request USDC payment via MetaMask / injected wallet
 */
export async function requestUSDCPayment(amountUSDC: number): Promise<string> {
  const ethereum = (window as any).ethereum;
  if (!ethereum) {
    throw new Error("No wallet found. Please install MetaMask or another Web3 wallet.");
  }

  // Request accounts
  const accounts = await ethereum.request({ method: "eth_requestAccounts" });
  if (!accounts?.length) throw new Error("No account connected");

  // Ensure Base chain
  const chainId = await ethereum.request({ method: "eth_chainId" });
  if (parseInt(chainId, 16) !== BASE_CHAIN_ID) {
    try {
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: "0x" + BASE_CHAIN_ID.toString(16) }],
      });
    } catch (switchError: any) {
      if (switchError.code === 4902) {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: "0x" + BASE_CHAIN_ID.toString(16),
            chainName: "Base",
            rpcUrls: [BASE_RPC],
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            blockExplorerUrls: ["https://basescan.org"],
          }],
        });
      } else {
        throw new Error("Please switch to Base network");
      }
    }
  }

  // Send USDC transfer
  const data = encodeTransferData(TREASURY_ADDRESS, amountUSDC);
  const txHash = await ethereum.request({
    method: "eth_sendTransaction",
    params: [{
      from: accounts[0],
      to: USDC_CONTRACT,
      data,
      value: "0x0",
    }],
  });

  return txHash;
}

/**
 * Verify payment on-chain and credit API balance via edge function
 */
export async function verifyAndCreditPayment(
  txHash: string,
  userId: string,
  tierId: string,
): Promise<{ success: boolean; error?: string }> {
  const { supabase } = await import("@/integrations/supabase/client");
  
  const { data, error } = await supabase.functions.invoke("verify-usdc-payment", {
    body: { txHash, userId, tierId },
  });

  if (error) return { success: false, error: error.message };
  if (!data?.success) return { success: false, error: data?.error || "Verification failed" };
  return { success: true };
}

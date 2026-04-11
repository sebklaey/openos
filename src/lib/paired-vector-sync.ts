/**
 * Paired Device Vector Sync — merges EDNA vectors AND wallets across paired devices
 * 
 * Each device pushes its EDNA vector to the backend periodically.
 * The merged vector (weighted average of all paired devices) is pulled
 * and used to update the local identity vault — so all devices
 * converge to the same identity.
 * 
 * Wallets are merged: all tokens from paired devices flow into one unified wallet.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { supabase } from "@/integrations/supabase/client";
import { loadVault, saveVault, cosSim } from "@/lib/identity";
import { mergeWalletBalances } from "@/lib/web4-tokens";

const SYNC_INTERVAL_KEY = "paired-vector-last-sync";
const WALLET_MERGE_KEY = "paired-wallet-merged";
const MIN_SYNC_INTERVAL_MS = 30_000; // sync at most every 30s

/** Push this device's current EDNA vector to the backend */
export async function pushDeviceVector(
  identityHash: string,
  deviceHash: string,
  weightedVector: number[],
  rawVector: number[],
  matchScore: number,
  ednaName?: string
): Promise<boolean> {
  // Rate-limit pushes
  const lastSync = Number(localStorage.getItem(SYNC_INTERVAL_KEY) || "0");
  if (Date.now() - lastSync < MIN_SYNC_INTERVAL_MS) return false;

  try {
    const { data, error } = await supabase.functions.invoke("device-pairing", {
      body: {
        action: "sync_vectors",
        identity_hash: identityHash,
        device_hash: deviceHash,
        weighted_vector: weightedVector,
        raw_vector: rawVector,
        match_score: matchScore,
        edna_name: ednaName,
      },
    });

    if (error || data?.error) {
      console.warn("[VectorSync] Push failed:", data?.error || error);
      return false;
    }

    localStorage.setItem(SYNC_INTERVAL_KEY, String(Date.now()));
    console.log("[VectorSync] ✓ Vector pushed to paired network");
    return true;
  } catch (err) {
    console.warn("[VectorSync] Push error:", err);
    return false;
  }
}

export interface MergedVectorResult {
  merged: number[] | null;
  deviceCount: number;
  primaryEdnaName: string | null;
  devices: Array<{
    device_hash: string;
    edna_name: string | null;
    match_score: number;
    weight: number;
    updated_at: string;
  }>;
}

/** Pull merged vector from all paired devices */
export async function pullMergedVector(identityHash: string): Promise<MergedVectorResult> {
  try {
    const { data, error } = await supabase.functions.invoke("device-pairing", {
      body: {
        action: "get_merged_vector",
        identity_hash: identityHash,
      },
    });

    if (error || !data) {
      return { merged: null, deviceCount: 0, primaryEdnaName: null, devices: [] };
    }

    return {
      merged: data.merged || null,
      deviceCount: data.device_count || 0,
      primaryEdnaName: data.primary_edna_name || null,
      devices: data.devices || [],
    };
  } catch {
    return { merged: null, deviceCount: 0, primaryEdnaName: null, devices: [] };
  }
}

/**
 * Apply merged vector to local identity vault.
 * Blends the merged (cross-device) vector into the local stored identity
 * so all devices converge to the same behavioral profile.
 * 
 * Uses a gentle blend (70% local + 30% merged) to avoid sudden jumps.
 */
export function applyMergedVectorToVault(
  mergedVector: number[],
  lockedEdnaName: string | null
): { applied: boolean; similarity: number } {
  if (!mergedVector || mergedVector.length === 0) {
    return { applied: false, similarity: 0 };
  }

  const vault = loadVault();
  if (vault.length === 0) return { applied: false, similarity: 0 };

  // Find the identity to update
  let target = lockedEdnaName
    ? vault.find(v => v.name === lockedEdnaName)
    : vault[0]; // fallback to first identity

  if (!target || !target.weightedVector) {
    return { applied: false, similarity: 0 };
  }

  const similarity = cosSim(target.weightedVector, mergedVector);

  // Only apply if vectors are reasonably similar (same person, different device noise)
  if (similarity < 0.5) {
    console.warn(`[VectorSync] Merged vector too different (${(similarity * 100).toFixed(1)}%) — skipping`);
    return { applied: false, similarity };
  }

  // Blend: 70% local + 30% merged (gentle convergence)
  target.weightedVector = target.weightedVector.map(
    (v, i) => v * 0.7 + (mergedVector[i] || 0) * 0.3
  );
  target.lastSeen = Date.now();
  saveVault(vault);

  console.log(`[VectorSync] ✓ Merged vector applied to "${target.name}" — similarity: ${(similarity * 100).toFixed(1)}%`);
  return { applied: true, similarity };
}

/**
 * Unify EDNA ID across paired devices.
 * The primary device's EDNA name becomes the canonical name.
 * All other identities in the vault are merged into this one.
 */
export function unifyEdnaIdentity(primaryEdnaName: string): {
  unified: boolean;
  mergedIdentities: string[];
} {
  if (!primaryEdnaName) return { unified: false, mergedIdentities: [] };

  const vault = loadVault();
  const primary = vault.find(v => v.name === primaryEdnaName);
  if (!primary) return { unified: false, mergedIdentities: [] };

  const mergedIdentities: string[] = [];

  // Merge all non-primary identities into the primary
  const toRemove: number[] = [];
  for (let i = 0; i < vault.length; i++) {
    if (vault[i].name === primaryEdnaName) continue;
    
    // Blend vectors: primary gets 80%, secondary 20%
    if (vault[i].weightedVector && primary.weightedVector) {
      primary.weightedVector = primary.weightedVector.map(
        (v, j) => v * 0.8 + (vault[i].weightedVector[j] || 0) * 0.2
      );
    }
    
    primary.visits += vault[i].visits || 0;
    primary.devices = [...new Set([
      ...(primary.devices || []),
      ...(vault[i].devices || []),
    ])];
    
    mergedIdentities.push(vault[i].name);
    toRemove.push(i);
  }

  // Remove merged identities (reverse order to preserve indices)
  for (const idx of toRemove.reverse()) {
    vault.splice(idx, 1);
  }

  if (mergedIdentities.length > 0) {
    primary.lastSeen = Date.now();
    saveVault(vault);
    console.log(`[VectorSync] ✓ Unified ${mergedIdentities.length} identities into "${primaryEdnaName}"`);
  }

  return { unified: mergedIdentities.length > 0, mergedIdentities };
}

/**
 * Merge wallets from paired devices.
 * Transfers all tokens from other device identities to this device's identity.
 */
export function mergeWalletsForPairedDevices(
  localIdentityHash: string,
  pairedDevices: Array<{ device_hash: string; edna_name: string | null }>
): { merged: boolean; totalTransferred: number } {
  // Check if already merged this session
  const mergeKey = `${WALLET_MERGE_KEY}-${localIdentityHash}`;
  const lastMerge = Number(localStorage.getItem(mergeKey) || "0");
  if (Date.now() - lastMerge < 300_000) { // at most every 5 minutes
    return { merged: false, totalTransferred: 0 };
  }

  let totalTransferred = 0;

  // Look for any other identity hashes stored locally that might have tokens
  // (from before pairing, or from other sessions on this device)
  const vault = loadVault();
  for (const entry of vault) {
    if (entry.name === localIdentityHash) continue;
    // Check if this is a known paired identity
    const isPaired = pairedDevices.some(d => d.edna_name === entry.name);
    if (isPaired || vault.length > 1) {
      const result = mergeWalletBalances(entry.name, localIdentityHash);
      totalTransferred += result.transferred.length;
    }
  }

  if (totalTransferred > 0) {
    localStorage.setItem(mergeKey, String(Date.now()));
    console.log(`[WalletMerge] ✓ Merged ${totalTransferred} assets into ${localIdentityHash.slice(0, 12)}`);
  }

  return { merged: totalTransferred > 0, totalTransferred };
}

/** Check if this device has paired devices */
export async function hasPairedDevices(identityHash: string): Promise<boolean> {
  try {
    const { data } = await supabase.functions.invoke("device-pairing", {
      body: { action: "list_devices", identity_hash: identityHash },
    });
    return (data?.count || 0) > 1;
  } catch {
    return false;
  }
}

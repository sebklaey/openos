/**
 * Paired Device Vector Sync — merges EDNA vectors across paired devices
 * 
 * Each device pushes its EDNA vector to the backend periodically.
 * The merged vector (weighted average of all paired devices) is pulled
 * and used to update the local identity vault — so all devices
 * converge to the same identity.
 * 
 * Wallets remain separate per device.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { supabase } from "@/integrations/supabase/client";
import { loadVault, saveVault, cosSim } from "@/lib/identity";

const SYNC_INTERVAL_KEY = "paired-vector-last-sync";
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
      return { merged: null, deviceCount: 0, devices: [] };
    }

    return {
      merged: data.merged || null,
      deviceCount: data.device_count || 0,
      devices: data.devices || [],
    };
  } catch {
    return { merged: null, deviceCount: 0, devices: [] };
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

/**
 * useSessionHeartbeat — Cross-Browser Detection & Data Fusion
 * 
 * Sends a heartbeat every 30s to the server with behavioral data.
 * Server detects when same device (IP) has multiple browsers open
 * and returns fused identity data from ALL active sessions.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getWeightedVector, loadVault } from "@/lib/identity";
import { resolveHardwareDNAProfile } from "@/lib/hardware-dna";

const HEARTBEAT_INTERVAL = 30000; // 30 seconds
const SESSION_ID_KEY = "openos-session-id";

function getOrCreateSessionId(): string {
  let id = sessionStorage.getItem(SESSION_ID_KEY);
  if (!id) {
    id = `ses-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_ID_KEY, id);
  }
  return id;
}

export interface CrossBrowserState {
  activeBrowsers: number;
  isMultiBrowser: boolean;
  crossBrowserSimilarity: number;
  fusedVector: number[];
  siblingBrowsers: Array<{ session_id: string; browser: string }>;
}

const INITIAL: CrossBrowserState = {
  activeBrowsers: 1,
  isMultiBrowser: false,
  crossBrowserSimilarity: 0,
  fusedVector: [],
  siblingBrowsers: [],
};

export function useSessionHeartbeat(identityHash: string, isActive: boolean) {
  const [crossBrowser, setCrossBrowser] = useState<CrossBrowserState>(INITIAL);
  const sessionId = useRef(getOrCreateSessionId());
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deviceKeyRef = useRef("");
  const fallbackKeysRef = useRef<string[]>([]);

  const ensureDeviceProfile = useCallback(async () => {
    if (deviceKeyRef.current) return;

    const profile = await resolveHardwareDNAProfile();
    deviceKeyRef.current = profile.canonicalHash;
    fallbackKeysRef.current = [...new Set([profile.effectiveHash, ...profile.legacyHashes].filter(Boolean))];
  }, []);

  const sendHeartbeat = useCallback(async () => {
    if (!isActive) return;

    try {
      await ensureDeviceProfile();

      // Get current behavioral vector from vault
      const vault = loadVault();
      let vector: number[] = [];
      if (vault.length > 0) {
        vector = vault[vault.length - 1].weightedVector || [];
      }

      const { data, error } = await supabase.functions.invoke("session-heartbeat", {
        body: {
          session_id: sessionId.current,
          identity_hash: identityHash || "",
          browser_fingerprint: deviceKeyRef.current || navigator.userAgent.slice(0, 50),
          device_key: deviceKeyRef.current,
          fallback_keys: fallbackKeysRef.current,
          behavioral_vector: vector,
        },
      });

      if (error) {
        console.warn("[Heartbeat] Error:", error.message);
        return;
      }

      if (data) {
        setCrossBrowser({
          activeBrowsers: data.active_browsers || 1,
          isMultiBrowser: data.is_multi_browser || false,
          crossBrowserSimilarity: data.cross_browser_similarity || 0,
          fusedVector: data.fused_vector || [],
          siblingBrowsers: (data.sibling_sessions || []).map((s: any) => ({
            session_id: s.session_id,
            browser: s.browser,
          })),
        });
      }
    } catch (err) {
      // Silent fail — heartbeat is non-critical
    }
  }, [ensureDeviceProfile, identityHash, isActive]);

  useEffect(() => {
    if (!isActive) return;

    // Send initial heartbeat
    sendHeartbeat();

    // Periodic heartbeat
    intervalRef.current = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);

    // Cleanup on unmount — session ends
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isActive, sendHeartbeat]);

  return crossBrowser;
}

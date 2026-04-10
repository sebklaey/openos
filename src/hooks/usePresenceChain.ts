/**
 * usePresenceChain — Interaction-based Proof-of-Continuous-Presence Chain
 * 
 * SYSTEM 2 — The Signing Chain.
 * 
 * Receives human proof data FROM System 1 (EDNA) and signs it into
 * an immutable, interaction-based blockchain.
 * 
 * The two systems interweave:
 * - System 1 (EDNA): Detects & recognizes the human (behavioral fingerprint)
 * - System 2 (Presence Chain): Signs & chains those proofs cryptographically
 * 
 * Master Login (Genesis Moment C) requires BOTH:
 * 1. System 1: EDNA identity match (same person recognized)
 * 2. System 2: Intact Presence Chain (unbroken cryptographic proof)
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */
import { useEffect, useRef, useState, useCallback } from "react";
import {
  loadChain, initChain, appendBlock, breakChain, resumeChain, getChainSummary,
  hashHumanProof, verifyChainIntegrity,
  type PresenceChainState, type ChainIntegrityResult,
} from "@/lib/presence-chain";
import { getStableHardwareDNA } from "@/lib/hardware-dna";
import { storeHashCnsa } from "@/lib/gasless-text";
import { useBackgroundInterval } from "@/hooks/useBackgroundTimer";

const IDLE_TIMEOUT_MS = 15_000;  // 15s without interaction = pause
const SIGN_INTERVAL_MS = 3_000;  // Sign every 3s during interaction

export interface PresenceChainStatus {
  exists: boolean;
  blockCount: number;
  totalInteractionTime: number;
  isBroken: boolean;
  isActive: boolean;
  isIdle: boolean;
  chainId: string;
  createdAt: number;
  integrity: ChainIntegrityResult | null;
}

/** Data fed FROM System 1 (EDNA) INTO System 2 (Presence Chain) */
export interface System1Feed {
  /** EDNA behavioral signals — the human fingerprint */
  signals: Record<string, number>;
  /** Total interaction events counted by EDNA */
  events: number;
  /** Session elapsed time */
  elapsed: number;
  /** Waldo certainty that this is the same person (0-1) */
  waldoCertainty: number;
  /** Whether Waldo has paused the EDNA chain (different user detected) */
  waldoPaused: boolean;
  /** EDNA identity match score (how well current user matches stored identity) */
  matchScore: number;
}

/** Master Login result — requires both System 1 + System 2 */
export interface MasterLoginResult {
  /** Overall: can the user log in? */
  authorized: boolean;
  /** System 1: EDNA recognizes this as the same human */
  system1Valid: boolean;
  /** System 2: Presence Chain is intact */
  system2Valid: boolean;
  /** Combined confidence score */
  confidence: number;
  /** Chain integrity details */
  chainIntegrity: ChainIntegrityResult;
  /** Reason for denial (if any) */
  reason?: string;
}

export function usePresenceChain() {
  const [status, setStatus] = useState<PresenceChainStatus>({
    exists: false, blockCount: 0, totalInteractionTime: 0,
    isBroken: false, isActive: false, isIdle: true,
    chainId: "", createdAt: 0, integrity: null,
  });

  const deviceIdRef = useRef<string>("");
  const lastInteractionRef = useRef<number>(Date.now());
  const isActiveRef = useRef(false);
  const chainInitRef = useRef(false);

  // System 1 feed — updated externally via feedFromSystem1()
  const system1Ref = useRef<System1Feed | null>(null);

  // Get device DNA once
  useEffect(() => {
    getStableHardwareDNA().then(dna => { deviceIdRef.current = dna; });
  }, []);

  // Track user interaction
  useEffect(() => {
    const onInteraction = () => { lastInteractionRef.current = Date.now(); };
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll", "pointerdown"];
    events.forEach(e => window.addEventListener(e, onInteraction, { passive: true }));
    return () => events.forEach(e => window.removeEventListener(e, onInteraction));
  }, []);

  const syncStatus = useCallback((active: boolean, integrity?: ChainIntegrityResult | null) => {
    const s = getChainSummary();
    setStatus({
      exists: s.exists, blockCount: s.blockCount,
      totalInteractionTime: s.totalTime, isBroken: s.isBroken,
      isActive: active, isIdle: !active,
      chainId: s.chainId, createdAt: s.createdAt,
      integrity: integrity ?? null,
    });
  }, []);

  /**
   * Feed data from System 1 (EDNA) into System 2.
   * Called by GlobalVerificationProvider every poll cycle.
   */
  const feedFromSystem1 = useCallback((feed: System1Feed) => {
    system1Ref.current = feed;

    // If Waldo detected a user switch → BREAK the Presence Chain
    if (feed.waldoPaused) {
      const chain = loadChain();
      if (chain && !chain.isBroken) {
        breakChain(`waldo-detected-user-switch|certainty:${feed.waldoCertainty.toFixed(4)}`);
        syncStatus(false);
        storeHashCnsa("0x0000000000000000000000000000000000000000",
          `presence-chain-break|waldo-trigger|certainty:${feed.waldoCertainty.toFixed(4)}|${Date.now()}`
        ).catch(() => {});
        console.error(`[PresenceChain] ✗ BROKEN by Waldo — user switch detected, certainty: ${(feed.waldoCertainty * 100).toFixed(1)}%`);
      }
      return;
    }

    // If chain is broken BUT System 1 now re-confirms the same human → RESUME
    const chain = loadChain();
    // Resume requires 95% certainty — matching the vault pattern threshold from System 1 search mode
    if (chain && chain.isBroken && !feed.waldoPaused && feed.waldoCertainty > 0.95 && feed.matchScore > 0.75) {
      const resumed = resumeChain();
      if (resumed) {
        syncStatus(true);
        storeHashCnsa("0x0000000000000000000000000000000000000000",
          `presence-chain-resume|waldo:${feed.waldoCertainty.toFixed(4)}|match:${feed.matchScore.toFixed(4)}|${Date.now()}`
        ).catch(() => {});
        console.log(`[PresenceChain] 🔗 RESUMED — System 1 re-confirmed same human (waldo: ${(feed.waldoCertainty * 100).toFixed(0)}%, match: ${(feed.matchScore * 100).toFixed(0)}%)`);
      }
    }
  }, [syncStatus]);

  // Main 3-second signing loop
  useEffect(() => {
    const iv = setInterval(async () => {
      const deviceId = deviceIdRef.current;
      if (!deviceId) return;

      const now = Date.now();
      const timeSinceInteraction = now - lastInteractionRef.current;
      const interacting = timeSinceInteraction < IDLE_TIMEOUT_MS;

      // If not interacting, pause (don't break chain)
      if (!interacting) {
        if (isActiveRef.current) {
          isActiveRef.current = false;
          syncStatus(false);
          console.log("[PresenceChain] ⏸ Paused — no interaction");
        }
        return;
      }

      isActiveRef.current = true;

      // Build proof hash: prefer System 1 (EDNA) data if available,
      // fall back to raw browser signals
      const feed = system1Ref.current;
      let proofHash: string;

      if (feed && feed.events > 0 && !feed.waldoPaused) {
        // USE EDNA DATA — this is where System 1 feeds into System 2
        proofHash = await hashHumanProof(feed.signals, feed.events, feed.elapsed);
      } else {
        // Fallback: raw interaction signals (no EDNA data yet)
        const rawSignals = collectInteractionSignals();
        proofHash = await hashHumanProof(rawSignals, Object.keys(rawSignals).length, timeSinceInteraction / 1000);
      }

      // Initialize chain if needed
      const existing = loadChain();
      if (!existing) {
        if (!chainInitRef.current) {
          chainInitRef.current = true;
          const state = await initChain(deviceId, proofHash);
          console.log(`[PresenceChain] 🔗 Genesis block — chain ${state.chainId.slice(0, 12)}…`);
          syncStatus(true);
        }
        return;
      }

      if (existing.isBroken) {
        // Chain is broken — System 1 must re-confirm the user via feedFromSystem1()
        // Don't sign new blocks until resumed, but keep the loop alive
        syncStatus(false);
        return;
      }

      // Append block with EDNA-enriched proof hash
      const result = await appendBlock(deviceId, proofHash);
      if (result) {
        const { state, block } = result;

        // Sign every 10th block to EIP-712 ledger (System 2 audit trail)
        if (block.index % 10 === 0) {
          const waldoScore = feed ? feed.waldoCertainty.toFixed(4) : "1.0000";
          const matchScore = feed ? feed.matchScore.toFixed(4) : "0.0000";
          storeHashCnsa("0x0000000000000000000000000000000000000000",
            `presence-block|#${block.index}|dev:${deviceId.slice(0, 12)}|hash:${block.hash.slice(0, 16)}|waldo:${waldoScore}|match:${matchScore}|${now}`
          ).catch(() => {});
        }

        if (block.index % 20 === 0) {
          const integrity = await verifyChainIntegrity(state);
          syncStatus(true, integrity);
          console.log(`[PresenceChain] 🔗 Block #${block.index} | integrity: ${integrity.valid ? "✓" : "✗"} | waldo: ${feed ? (feed.waldoCertainty * 100).toFixed(0) : "?"}%`);
        } else {
          syncStatus(true);
        }
      } else {
        syncStatus(true);
      }
    }, SIGN_INTERVAL_MS);

    return () => clearInterval(iv);
  }, [syncStatus]);

  /**
   * MASTER LOGIN — Genesis Moment C Authentication
   * 
   * Requires BOTH systems to validate:
   * - System 1 (EDNA): Must recognize the current user as the same human
   * - System 2 (Presence Chain): Must have an intact, unbroken chain
   * 
   * This is the ultimate proof: "The same person who built this chain
   * over N months is the one sitting here right now."
   */
  const masterLogin = useCallback(async (): Promise<MasterLoginResult> => {
    const feed = system1Ref.current;
    const chain = loadChain();

    // System 1 check: EDNA recognizes this human
    const system1Valid = !!(
      feed &&
      !feed.waldoPaused &&
      feed.waldoCertainty > 0.90 &&
      feed.matchScore > 0.75
    );

    // System 2 check: Presence Chain is intact
    if (!chain) {
      return {
        authorized: false, system1Valid, system2Valid: false,
        confidence: 0, reason: "No presence chain exists",
        chainIntegrity: {
          valid: false, totalBlocks: 0, totalInteractionTime: 0,
          longestGap: 0, averageGap: 0, firstBlock: 0, lastBlock: 0,
          reason: "No chain",
        },
      };
    }

    const integrity = await verifyChainIntegrity(chain);
    const system2Valid = integrity.valid && !chain.isBroken;

    // Combined confidence: geometric mean of both systems
    const s1Conf = feed ? Math.min(feed.waldoCertainty, feed.matchScore) : 0;
    const s2Conf = system2Valid ? 1.0 : 0;
    const combinedConfidence = Math.sqrt(s1Conf * s2Conf);

    // BOTH must pass for authorization
    const authorized = system1Valid && system2Valid && combinedConfidence > 0.85;

    const result: MasterLoginResult = {
      authorized,
      system1Valid,
      system2Valid,
      confidence: combinedConfidence,
      chainIntegrity: integrity,
      reason: !system1Valid && !system2Valid
        ? "Neither system validates — unknown user on broken chain"
        : !system1Valid
          ? "System 1 failed — EDNA does not recognize this person"
          : !system2Valid
            ? "System 2 failed — Presence Chain is broken or tampered"
            : undefined,
    };

    // Sign the login attempt to the ledger
    storeHashCnsa("0x0000000000000000000000000000000000000000",
      `master-login|authorized:${authorized}|s1:${system1Valid}|s2:${system2Valid}|conf:${combinedConfidence.toFixed(4)}|blocks:${integrity.totalBlocks}|${Date.now()}`
    ).catch(() => {});

    syncStatus(isActiveRef.current, integrity);
    return result;
  }, [syncStatus]);

  const forceBreak = useCallback((reason: string) => {
    breakChain(reason);
    syncStatus(false);
  }, [syncStatus]);

  return { status, feedFromSystem1, masterLogin, verifyForLogin: masterLogin, forceBreak };
}

function collectInteractionSignals(): Record<string, number> {
  return {
    timestamp: Date.now(),
    screenWidth: window.screen.width || 0,
    screenHeight: window.screen.height || 0,
    colorDepth: window.screen.colorDepth || 0,
    pixelRatio: window.devicePixelRatio || 1,
    timezone: new Date().getTimezoneOffset(),
    language: navigator.languages?.length || 1,
    touchPoints: navigator.maxTouchPoints || 0,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    randomEntropy: Math.random(),
  };
}

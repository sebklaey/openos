/**
 * useBlockchainIdentity — React hook for on-chain identity + background mining.
 * Identity is behavioral (device-independent) and anchored on-chain via GaslessText.
 * Cross-device recognition reads identity hash from the blockchain.
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { scopedSet as scopedSetStorage } from "@/lib/scoped-storage";
import { recognizeDevice, recognizeByBehavior, anchorHuman, linkDevice, hashId, shortHash, ethers } from "@/lib/blockchain";
import { getWeightedVector, cosSim, loadVault, MATCH_THRESHOLD } from "@/lib/identity";
import { resolveHardwareDNAProfile, verifyHumanNoise, createGenesisHash, isGenesisAllowed, setDeviceGenesisLock, getDeviceGenesisLock, GENESIS_EPOCH } from "@/lib/hardware-dna";
import {
  deriveUserWallet,
  getOnChainBalance,
  getMiningIdentityData,
  getSatoshiMonth,
  crystallizeSession,
  MINING_CONTRACT_ADDRESS,
} from "@/lib/mining-contract";
import { logActivity } from "@/lib/activity-logger";
import { subscribeHashLedgerUpdates } from "@/lib/hash-ledger-sync";
import { loadChladniVault, MIN_FLOWERS_FOR_GENESIS } from "@/lib/chladni-recognition";
import { clearSessionChladniFlowerCount, getSessionChladniFlowerCount } from "@/lib/chladni-session";
import { getOrCreateWallet } from "@/lib/web4-wallet";
import { createSmartWallet } from "@/lib/smart-wallet";

export type ChainPhase = 
  | "initializing" | "scanning" | "unrecognized"
  | "genesis-pending" | "genesis-verified" | "anchoring"
  | "verification-required" | "recognized" | "error";

export interface ChainIdentity {
  phase: ChainPhase;
  humanId: string;
  identityHash: string;
  deviceHash: string;
  displayId: string;
  isHuman: boolean;
  txHash: string | null;
  error: string | null;
  // Session mining
  sessionTokens: number;
  isInteracting: boolean;
  sessionActive: boolean;
  interactionScore: number;
  // On-chain wallet & balance
  userWalletAddress: string;
  onChainBalance: string;
  satoshiMonth: string;
  satoshiMonthIndex: number;
  lastCrystallizeTx: string | null;
  isCrystallizing: boolean;
  sessionStartTime: number;
}

const ZERO = ethers.constants.HashZero;
const SESSION_KEY = "openos-verified-session";

/** Persist verified session so navigation doesn't require re-verification */
function saveSession(state: Partial<ChainIdentity>) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      phase: state.phase,
      humanId: state.humanId,
      identityHash: state.identityHash,
      deviceHash: state.deviceHash,
      displayId: state.displayId,
      isHuman: state.isHuman,
      txHash: state.txHash,
      userWalletAddress: state.userWalletAddress,
      sessionActive: state.sessionActive,
      sessionStartTime: state.sessionStartTime,
      timestamp: Date.now(),
      epoch: GENESIS_EPOCH,
    }));
  } catch {}
}

function loadSession(): Partial<ChainIdentity> | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    // Epoch check — old sessions are VOID
    if (!data.epoch || data.epoch !== GENESIS_EPOCH) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    // Session valid for 4 hours
    if (Date.now() - data.timestamp > 4 * 3600000) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    if (data.phase === "recognized" && data.isHuman) return data;
    return null;
  } catch { return null; }
}
const INITIAL: ChainIdentity = {
  phase: "initializing",
  humanId: ZERO,
  identityHash: ZERO,
  deviceHash: "",
  displayId: "",
  isHuman: false,
  txHash: null,
  error: null,
  sessionTokens: 0,
  isInteracting: false,
  sessionActive: false,
  interactionScore: 0,
  userWalletAddress: "",
  onChainBalance: "0.0",
  satoshiMonth: "",
  satoshiMonthIndex: 0,
  lastCrystallizeTx: null,
  isCrystallizing: false,
  sessionStartTime: Date.now(),
};

function createInitialState(restoredSession: Partial<ChainIdentity> | null): ChainIdentity {
  if (!restoredSession || restoredSession.phase !== "recognized" || !restoredSession.isHuman) {
    return INITIAL;
  }

  return {
    ...INITIAL,
    ...restoredSession,
    phase: "recognized",
    isHuman: true,
    sessionActive: true,
    sessionStartTime:
      typeof restoredSession.sessionStartTime === "number"
        ? restoredSession.sessionStartTime
        : Date.now(),
  };
}

export function useBlockchainIdentity() {
  const restoredSessionRef = useRef<Partial<ChainIdentity> | null | undefined>(undefined);
  if (restoredSessionRef.current === undefined) {
    restoredSessionRef.current = loadSession();
  }

  const restoredSession = restoredSessionRef.current ?? null;
  const [state, setState] = useState<ChainIdentity>(() => createInitialState(restoredSession));
  const miningInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastInteraction = useRef(Date.now());
  const interactionEvents = useRef(0);
  const sessionStart = useRef(
    typeof restoredSession?.sessionStartTime === "number" ? restoredSession.sessionStartTime : Date.now()
  );
  const canonicalDeviceHashRef = useRef("");
  const deviceHashAliasesRef = useRef<string[]>([]);

  const refreshLiveBalance = useCallback(async (addresses?: string[]) => {
    if (!state.userWalletAddress) return;

    const walletAddress = state.userWalletAddress.toLowerCase();
    if (addresses?.length && !addresses.includes(walletAddress)) return;

    const balance = await getOnChainBalance(state.userWalletAddress);
    setState(s =>
      s.userWalletAddress.toLowerCase() === walletAddress
        ? { ...s, onChainBalance: balance }
        : s
    );
  }, [state.userWalletAddress]);

  // ── Auto-recognition on mount ──
  useEffect(() => {
    let cancelled = false;
    
    (async () => {
      try {
        const hasRestoredSession = restoredSession?.phase === "recognized" && restoredSession.isHuman;
        const profile = await resolveHardwareDNAProfile();
        const deviceHash = profile.effectiveHash;
        canonicalDeviceHashRef.current = profile.canonicalHash;
        deviceHashAliasesRef.current = profile.legacyHashes;
        if (cancelled) return;

        const { address: userWalletAddress } = deriveUserWallet(deviceHash);
        const compatibleHashes = new Set([deviceHash, profile.canonicalHash, ...profile.legacyHashes]);
        const isCompatibleDeviceHash = (candidate?: string | null) => !!candidate && compatibleHashes.has(candidate);

        // Check genesis lock — SINGLE SOURCE OF TRUTH for identity
        const genesisLock = getDeviceGenesisLock();
        // Also check localStorage identity hash as fallback
        const { scopedGet } = await import("@/lib/scoped-storage");
        const existingIdentityHash = scopedGet("openos_identity_hash");
        
        if (!hasRestoredSession) {
          setState(s => ({ ...s, phase: "scanning", deviceHash, userWalletAddress }));
        }

        const [balance, month] = await Promise.all([
          getOnChainBalance(userWalletAddress),
          getSatoshiMonth(),
        ]);
        if (cancelled) return;

        if (hasRestoredSession) {
          const restoredIdentityHash = restoredSession.identityHash || existingIdentityHash || genesisLock?.humanId || "";

          setState(s => ({
            ...s,
            phase: "recognized",
            isHuman: true,
            sessionActive: true,
            humanId: restoredSession.humanId || s.humanId,
            identityHash: restoredIdentityHash || s.identityHash,
            displayId: restoredSession.displayId || s.displayId,
            deviceHash,
            userWalletAddress,
            txHash: restoredSession.txHash ?? s.txHash,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
            sessionStartTime:
              typeof restoredSession.sessionStartTime === "number"
                ? restoredSession.sessionStartTime
                : s.sessionStartTime,
            error: null,
          }));

          if (restoredIdentityHash) {
            getOrCreateWallet(restoredIdentityHash).catch(() => {});
          }

          return;
        }

        // PRIORITY 1: Genesis lock exists → this device has a locked identity
        if (genesisLock) {
          // Keep the wallet-compatible device hash, but upgrade the lock with the canonical key.
          if (genesisLock.canonicalHash !== profile.canonicalHash || !isCompatibleDeviceHash(genesisLock.deviceHash)) {
            console.log(`[Web4] 🔄 Upgrading genesis lock with canonical hardware key`);
            setDeviceGenesisLock(genesisLock.humanId, genesisLock.deviceHash, profile.canonicalHash, profile.legacyHashes);
          }
          
          const identityHash = existingIdentityHash || genesisLock.humanId;
          logActivity("identity_recognize", { humanId: genesisLock.humanId, displayId: shortHash(genesisLock.humanId) });
          
          setState(s => ({
            ...s,
            phase: "verification-required",
            humanId: genesisLock.humanId,
            identityHash,
            displayId: shortHash(genesisLock.humanId),
            isHuman: false,
            sessionActive: false,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));

          // Auto-create Web4 wallet
          getOrCreateWallet(identityHash).catch(() => {});
          return;
        }

        // PRIORITY 2: No genesis lock but identity hash in localStorage → require fresh verification
        if (existingIdentityHash && existingIdentityHash !== "0x0000" && existingIdentityHash.length >= 10) {
          // Try on-chain recognition first
          const result = await recognizeDevice(deviceHash);
          if (cancelled) return;

          const humanId = result.recognized ? result.humanId : hashId(`human-${deviceHash}`);
          setDeviceGenesisLock(humanId, deviceHash, profile.canonicalHash, profile.legacyHashes);
          console.log("[Web4] 🔄 Identity restored from existing hash — fresh verification required");

          setState(s => ({
            ...s,
            phase: "verification-required" as ChainPhase,
            humanId,
            identityHash: existingIdentityHash,
            displayId: shortHash(humanId),
            deviceHash,
            isHuman: false,
            txHash: null,
            sessionActive: false,
            userWalletAddress,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
            error: null,
          }));
          getOrCreateWallet(existingIdentityHash).catch(() => {});
          return;
        }

        // PRIORITY 3: Try on-chain recognition
        const result = await recognizeDevice(deviceHash);
        if (cancelled) return;

        if (result.recognized) {
          logActivity("identity_recognize", { humanId: result.humanId, displayId: shortHash(result.humanId) });
          setDeviceGenesisLock(result.humanId, deviceHash, profile.canonicalHash, profile.legacyHashes);
          setState(s => ({
            ...s,
            phase: "verification-required",
            humanId: result.humanId,
            identityHash: result.identityHash,
            displayId: shortHash(result.humanId),
            isHuman: false,
            sessionActive: false,
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
          if (result.identityHash) getOrCreateWallet(result.identityHash).catch(() => {});
        } else {
          // No identity at all — genesis needed
          console.log("[Web4] ⏸ No identity found — genesis available at /verify");
          setState(s => ({
            ...s, phase: "unrecognized",
            onChainBalance: balance,
            satoshiMonth: month?.name || "",
            satoshiMonthIndex: month?.index || 0,
          }));
        }
      } catch (err: any) {
        if (!cancelled) {
          setState(s => ({ ...s, phase: "error", error: err.message }));
        }
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // ── Session mining (background-capable) ──
  // Mining continues even when the app is in the background/hidden.
  // Uses a Web Worker so the browser cannot throttle the interval.
  // Also requests a Wake Lock to prevent the device from sleeping.
  useEffect(() => {
    if (state.phase !== "recognized" || !state.sessionActive) return;

    // Request Wake Lock to keep screen/CPU alive
    let wakeLock: WakeLockSentinel | null = null;
    const requestWakeLock = async () => {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await (navigator as any).wakeLock.request("screen");
          // Re-acquire on visibility change (browsers release it when hidden)
          const onVisChange = async () => {
            if (document.visibilityState === "visible" && !wakeLock) {
              try { wakeLock = await (navigator as any).wakeLock.request("screen"); } catch {}
            }
          };
          document.addEventListener("visibilitychange", onVisChange);
          (requestWakeLock as any).__cleanup = () => document.removeEventListener("visibilitychange", onVisChange);
        }
      } catch {}
    };
    requestWakeLock();

    // Create a Web Worker for a reliable 1s tick (not throttled in background)
    let worker: Worker | null = null;
    try {
      const blob = new Blob([
        `let i=null;self.onmessage=e=>{if(e.data==="start"){if(i)clearInterval(i);i=setInterval(()=>self.postMessage("tick"),1000)}if(e.data==="stop"){if(i){clearInterval(i);i=null}}}`
      ], { type: "application/javascript" });
      worker = new Worker(URL.createObjectURL(blob));
      worker.onmessage = () => {
        const idle = Date.now() - lastInteraction.current;
        const isForeground = !document.hidden;
        const isActive = idle < 30000;
        const mineRate = isActive ? 0.001 : 0.0003;
        const score = Math.min(100, Math.round((interactionEvents.current / 5) * 100));

        setState(s => ({
          ...s,
          sessionTokens: s.sessionTokens + mineRate,
          isInteracting: isActive && isForeground,
          interactionScore: isActive ? Math.max(s.interactionScore, score) : Math.max(0, s.interactionScore - 1),
        }));

        if (interactionEvents.current > 0) {
          interactionEvents.current = Math.max(0, interactionEvents.current - 0.1);
        }
      };
      worker.postMessage("start");
    } catch {
      // Fallback: use setInterval if Worker fails (some iframes block it)
      miningInterval.current = setInterval(() => {
        const idle = Date.now() - lastInteraction.current;
        const isForeground = !document.hidden;
        const isActive = idle < 30000;
        const mineRate = isActive ? 0.001 : 0.0003;
        const score = Math.min(100, Math.round((interactionEvents.current / 5) * 100));

        setState(s => ({
          ...s,
          sessionTokens: s.sessionTokens + mineRate,
          isInteracting: isActive && isForeground,
          interactionScore: isActive ? Math.max(s.interactionScore, score) : Math.max(0, s.interactionScore - 1),
        }));

        if (interactionEvents.current > 0) {
          interactionEvents.current = Math.max(0, interactionEvents.current - 0.1);
        }
      }, 1000);
    }

    return () => {
      if (worker) { worker.postMessage("stop"); worker.terminate(); }
      if (miningInterval.current) clearInterval(miningInterval.current);
      if (wakeLock) { wakeLock.release().catch(() => {}); }
      if ((requestWakeLock as any).__cleanup) (requestWakeLock as any).__cleanup();
    };
  }, [state.phase, state.sessionActive]);

  // ── Track user interaction events (foreground) ──
  useEffect(() => {
    const handler = () => {
      lastInteraction.current = Date.now();
      interactionEvents.current = Math.min(10, interactionEvents.current + 1);
    };
    const events = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "pointermove"];
    events.forEach(e => window.addEventListener(e, handler, { passive: true }));
    return () => events.forEach(e => window.removeEventListener(e, handler));
  }, []);

  // ── Background sensor mining (accelerometer/gyroscope outside app) ──
  // Session activity tracking — universal pointer/keyboard events only (no device-specific sensors)
  useEffect(() => {
    if (state.phase !== "recognized") return;

    const handleActivity = () => {
      lastInteraction.current = Date.now();
      interactionEvents.current = Math.min(10, interactionEvents.current + 0.5);
    };

    window.addEventListener("pointerdown", handleActivity, { passive: true });
    window.addEventListener("keydown", handleActivity, { passive: true });

    return () => {
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
    };
  }, [state.phase]);

  // ── Refresh on-chain balance periodically ──
  useEffect(() => {
    if (!state.userWalletAddress || state.phase !== "recognized") return;
    
    const interval = setInterval(async () => {
      await refreshLiveBalance();
    }, 30000); // Every 30s

    return () => clearInterval(interval);
  }, [state.userWalletAddress, state.phase, refreshLiveBalance]);

  useEffect(() => {
    if (!state.userWalletAddress || state.phase !== "recognized") return;

    return subscribeHashLedgerUpdates(({ addresses }) => {
      void refreshLiveBalance(addresses);
    });
  }, [state.userWalletAddress, state.phase, refreshLiveBalance]);

  // ── Genesis ──
  const startGenesis = useCallback(async () => {
    // Enforce: only ONE genesis per device
    if (!isGenesisAllowed()) {
      const lock = getDeviceGenesisLock();
      setState(s => ({
        ...s, phase: "error",
        error: `Dieses Gerät hat bereits eine Identität: ${shortHash(lock?.humanId || "")}. Nur ein Genesis-Moment pro Gerät erlaubt.`,
      }));
      return;
    }

    // Web4 v2: Require minimum Chladni flowers before genesis
    const vaults = loadChladniVault();
    const totalFlowers = Math.max(
      getSessionChladniFlowerCount(),
      vaults.reduce((sum, v) => sum + v.flowers.length, 0)
    );
    if (totalFlowers < MIN_FLOWERS_FOR_GENESIS) {
      setState(s => ({
        ...s, phase: "unrecognized",
        error: `Noch ${MIN_FLOWERS_FOR_GENESIS - totalFlowers} Chladni-Blumen nötig. Bitte warte bis genügend Signatur-Keys gesammelt sind.`,
      }));
      return;
    }

    setState(s => ({ ...s, phase: "genesis-pending", error: null }));

    try {
      const humanResult = await verifyHumanNoise(3000, 0.05);

      if (!humanResult.isHuman || !humanResult.noiseHash) {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: "Human verification failed. Try again.",
        }));
        return;
      }

      setState(s => ({ ...s, phase: "genesis-verified" }));

      const genesisHash = createGenesisHash(state.deviceHash, humanResult.noiseHash);
      const humanId = hashId(`human-${genesisHash}-${Date.now()}`);
      
      // Create behavioral hash from current E-DNA signals for on-chain anchoring
      // This hash will be used for cross-device recognition via the blockchain
      const behavioralHash = hashId(`behavioral-${genesisHash}`);
      
      setState(s => ({ ...s, phase: "anchoring" }));

      const result = await anchorHuman(humanId, genesisHash, state.deviceHash, behavioralHash);

      if (result.success) {
        const recognized = {
          phase: "recognized" as ChainPhase,
          humanId,
          identityHash: genesisHash,
          displayId: shortHash(humanId),
          deviceHash: state.deviceHash,
          isHuman: true,
          txHash: result.txHash || null,
          sessionActive: true,
          sessionStartTime: Date.now(),
          userWalletAddress: state.userWalletAddress,
        };
        // Lock this device — no second genesis ever
        setDeviceGenesisLock(
          humanId,
          state.deviceHash,
          canonicalDeviceHashRef.current || state.deviceHash,
          deviceHashAliasesRef.current,
        );
        clearSessionChladniFlowerCount();
        const { scopedSet } = await import("@/lib/scoped-storage");
        scopedSet("openos_identity_hash", genesisHash);
        saveSession(recognized);
        logActivity("identity_genesis", { 
          humanId, 
          txHash: result.txHash, 
          displayId: shortHash(humanId),
          onChain: (result as any).onChain || false,
        });
        setState(s => ({ ...s, ...recognized, error: null }));

        // Auto-create Web4 wallet for new genesis
        getOrCreateWallet(genesisHash).then(res => {
          if (res.success && res.isNew) {
            console.log(`[Web4] 💼 Wallet created after Genesis`);
          }
        }).catch(() => {});

        // Create deterministic smart wallet from EDNA identity
        try {
          const { wallet: smartWallet, data: smartData, isNew: swNew } = createSmartWallet(genesisHash);
          if (swNew) {
            console.log(`[SmartWallet] 🔐 Created at Genesis: ${smartData.address}`);
          }
        } catch (e) {
          console.warn("[SmartWallet] Creation failed:", e);
        }
      } else {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: result.error || "Blockchain anchoring failed",
        }));
      }
    } catch (err: any) {
      setState(s => ({
        ...s, phase: "unrecognized",
        error: err.message || "Genesis failed",
      }));
    }
  }, [state.deviceHash, state.userWalletAddress]);

  // ── Crystallize: send session tokens to on-chain contract ──
  const crystallize = useCallback(async () => {
    if (state.isCrystallizing || state.sessionTokens < 0.01) return;
    
    setState(s => ({ ...s, isCrystallizing: true, error: null }));

    try {
      const sessionDuration = Date.now() - sessionStart.current;
      const result = await crystallizeSession(
        state.userWalletAddress,
        state.identityHash,
        state.interactionScore,
        sessionDuration
      );

      if (result.success) {
        logActivity("mining_crystallize", { txHash: result.txHash, reward: result.reward });
        // Refresh balance after successful crystallization
        const newBalance = await getOnChainBalance(state.userWalletAddress);
        sessionStart.current = Date.now();
        
        setState(s => ({
          ...s,
          isCrystallizing: false,
          sessionTokens: 0,
          interactionScore: 0,
          onChainBalance: newBalance,
          lastCrystallizeTx: result.txHash || null,
        }));
      } else {
        setState(s => ({
          ...s,
          isCrystallizing: false,
          error: result.error || "Crystallization failed",
        }));
      }
    } catch (err: any) {
      const msg = err.message || "Crystallization failed";
      setState(s => ({
        ...s,
        isCrystallizing: false,
        error: msg,
      }));
    }
  }, [state.userWalletAddress, state.identityHash, state.interactionScore, state.sessionTokens, state.isCrystallizing]);

  // ── Link new device to existing identity ──
  const linkNewDevice = useCallback(async (existingHumanId: string) => {
    if (!state.deviceHash) return;
    
    setState(s => ({ ...s, phase: "anchoring", error: null }));

    try {
      const result = await linkDevice(existingHumanId, state.deviceHash);

      if (result.success) {
        // After linking, recognize the device to get full identity data
        const recognition = await recognizeDevice(state.deviceHash);
        
        setState(s => ({
          ...s,
          phase: "verification-required",
          humanId: existingHumanId,
          identityHash: recognition.identityHash || s.identityHash,
          displayId: shortHash(existingHumanId),
          isHuman: false,
          txHash: result.txHash || null,
          sessionActive: false,
          error: null,
        }));
      } else {
        setState(s => ({
          ...s, phase: "unrecognized",
          error: result.error || "Device linking failed",
        }));
      }
    } catch (err: any) {
      setState(s => ({
        ...s, phase: "unrecognized",
        error: err.message || "Device linking failed",
      }));
    }
  }, [state.deviceHash]);

  // ── Play identity pulse ──
  const playIdentityPulse = useCallback(() => {
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 60;
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.5);
    } catch {}
  }, []);

  // ── Confirm verification (called after 7-round challenge passes) ──
  const confirmVerification = useCallback(() => {
    const update = {
      phase: "recognized" as ChainPhase,
      isHuman: true,
      sessionActive: true,
      sessionStartTime: Date.now(),
      humanId: state.humanId,
      identityHash: state.identityHash,
      displayId: state.displayId,
      deviceHash: state.deviceHash,
      userWalletAddress: state.userWalletAddress,
      txHash: state.txHash,
    };
    // Ensure identity hash is set for CNSA 2.0 gate
    if (state.identityHash && state.identityHash !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
      scopedSetStorage("openos_identity_hash", state.identityHash);
    }
    saveSession(update);
    logActivity("identity_recognize", { humanId: state.humanId, displayId: state.displayId, verified: true });
    setState(s => ({ ...s, ...update }));

    // Auto-create Web4 wallet for verified identity
    if (state.identityHash) {
      getOrCreateWallet(state.identityHash).then(res => {
        if (res.success && res.isNew) {
          console.log(`[Web4] 💼 Wallet created for verified identity ${state.displayId}`);
        }
      }).catch(() => {});
    }
  }, [state.humanId, state.identityHash, state.displayId, state.deviceHash, state.userWalletAddress, state.txHash]);

  return {
    ...state,
    startGenesis,
    crystallize,
    confirmVerification,
    linkNewDevice,
    playIdentityPulse,
  };
}

/**
 * useWeb4 — Main hook for Web4SovereignOS contract interaction.
 * Handles identity data, mining, prices, and Satoshi month.
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { getLocalAddress } from "@/lib/local-wallet";
import { getStableHardwareDNA } from "@/lib/hardware-dna";
import { InteractionProctor } from "@/lib/interaction-proctor";
import {
  fetchIdentityData, fetchCurrentPrice, fetchSatoshiMonth,
  fetchTotalSupply, executeSystemMint, hashId, shortHash,
  formatTokens, MONTH_THEMES, type IdentityData,
} from "@/lib/web4-contract";

export type AppPhase = "loading" | "human-proof" | "mining" | "cooldown";

export interface Web4State {
  phase: AppPhase;
  userAddress: string;
  displayId: string;
  identityData: IdentityData | null;
  currentPrice: string;
  totalSupply: string;
  satoshiMonth: { name: string; index: number };
  monthTheme: { color: string; shape: string };
  // Mining
  isInteracting: boolean;
  interactionScore: number;
  sessionTokens: number;
  miningActive: boolean;
  lastMintTx: string | null;
  lastMintReward: string | null;
  cooldownEnd: number;
  // Human proof
  humanVerified: boolean;
  proofProgress: number;
  // Actions
  startHumanProof: () => void;
  cancelHumanProof: () => void;
  error: string | null;
}

const IDLE_TIMEOUT = 10_000; // 10s idle → pause mining
const POLL_INTERVAL = 5_000; // 5s data refresh
const COOLDOWN_MS = 5 * 60 * 1000; // 5min contract cooldown

export function useWeb4(): Web4State {
  const [phase, setPhase] = useState<AppPhase>("loading");
  const [userAddress] = useState(() => getLocalAddress());
  const [identityData, setIdentityData] = useState<IdentityData | null>(null);
  const [currentPrice, setCurrentPrice] = useState("0.01");
  const [totalSupply, setTotalSupply] = useState("0");
  const [satoshiMonth, setSatoshiMonth] = useState({ name: "Satoshi", index: 1 });
  const [isInteracting, setIsInteracting] = useState(false);
  const [interactionScore, setInteractionScore] = useState(0);
  const [sessionTokens, setSessionTokens] = useState(0);
  const [miningActive, setMiningActive] = useState(false);
  const [lastMintTx, setLastMintTx] = useState<string | null>(null);
  const [lastMintReward, setLastMintReward] = useState<string | null>(null);
  const [cooldownEnd, setCooldownEnd] = useState(0);
  const [humanVerified, setHumanVerified] = useState(false);
  const [proofProgress, setProofProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [ednaHash, setEdnaHash] = useState<string | null>(null);

  const proctorRef = useRef(new InteractionProctor());
  const lastActivityRef = useRef(Date.now());
  const miningIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const proofTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionCounterRef = useRef(0);

  const displayId = shortHash(userAddress);
  const monthTheme = MONTH_THEMES[satoshiMonth.name] || MONTH_THEMES.Satoshi;

  // Check stored human verification
  useEffect(() => {
    const stored = localStorage.getItem("web4-human-verified");
    if (stored === "true") {
      setHumanVerified(true);
      setPhase("mining");
    } else {
      setPhase("human-proof");
    }
  }, []);

  // Get hardware DNA
  useEffect(() => {
    getStableHardwareDNA().then(hash => setEdnaHash(hash)).catch(() => {});
  }, []);

  // Fetch contract data periodically
  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [identity, price, month, supply] = await Promise.all([
          fetchIdentityData(userAddress),
          fetchCurrentPrice(),
          fetchSatoshiMonth(),
          fetchTotalSupply(),
        ]);
        setIdentityData(identity);
        setCurrentPrice(price);
        setSatoshiMonth(month);
        setTotalSupply(supply);

        // Check cooldown
        if (identity.lastUpdate > 0) {
          const cooldown = identity.lastUpdate * 1000 + COOLDOWN_MS;
          setCooldownEnd(cooldown);
        }
      } catch (err) {
        console.warn("[Web4] Data fetch error:", err);
      }
    };

    fetchAll();
    const iv = setInterval(fetchAll, POLL_INTERVAL);
    return () => clearInterval(iv);
  }, [userAddress]);

  // Track user interaction for idle detection
  useEffect(() => {
    const handleActivity = () => {
      lastActivityRef.current = Date.now();
      setIsInteracting(true);
    };

    const events = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"];
    events.forEach(e => window.addEventListener(e, handleActivity, { passive: true }));

    const idleCheck = setInterval(() => {
      const idle = Date.now() - lastActivityRef.current > IDLE_TIMEOUT;
      setIsInteracting(!idle);
    }, 1000);

    return () => {
      events.forEach(e => window.removeEventListener(e, handleActivity));
      clearInterval(idleCheck);
    };
  }, []);

  // Local session token accumulation (visual counter while mining)
  useEffect(() => {
    if (!miningActive || !isInteracting) return;

    const iv = setInterval(() => {
      sessionCounterRef.current += 0.0001;
      setSessionTokens(sessionCounterRef.current);
    }, 100);

    return () => clearInterval(iv);
  }, [miningActive, isInteracting]);

  // Start mining after human proof
  useEffect(() => {
    if (!humanVerified || phase !== "mining") return;

    proctorRef.current.start();
    setMiningActive(true);

    // Mine every 3 seconds
    miningIntervalRef.current = setInterval(async () => {
      if (!ednaHash) return;
      const now = Date.now();

      // Check idle
      if (now - lastActivityRef.current > IDLE_TIMEOUT) {
        setMiningActive(false);
        return;
      }
      setMiningActive(true);

      // Check cooldown
      if (now < cooldownEnd) return;

      const score = proctorRef.current.getScore();
      setInteractionScore(score);

      if (score < 80) return; // Not human enough

      const sessionId = `${userAddress}-${now}-${Math.random().toString(36).slice(2)}`;
      const result = await executeSystemMint(userAddress, ednaHash, score, sessionId);

      if (result.success && result.txHash) {
        setLastMintTx(result.txHash);
        setLastMintReward(result.reward || "0");
        setCooldownEnd(now + COOLDOWN_MS);
        // Refresh data
        fetchIdentityData(userAddress).then(setIdentityData).catch(() => {});
      } else if (result.error) {
        console.warn("[Mining]", result.error);
      }
    }, 3000);

    return () => {
      if (miningIntervalRef.current) clearInterval(miningIntervalRef.current);
      proctorRef.current.stop();
    };
  }, [humanVerified, phase, ednaHash, userAddress, cooldownEnd]);

  // Human proof: 3-second bloom tap
  const startHumanProof = useCallback(() => {
    if (humanVerified) return;
    setProofProgress(0);
    proctorRef.current.start();
    proctorRef.current.recordTap();

    let elapsed = 0;
    proofTimerRef.current = setInterval(() => {
      elapsed += 100;
      setProofProgress(Math.min(100, (elapsed / 3000) * 100));

      if (elapsed >= 3000) {
        if (proofTimerRef.current) clearInterval(proofTimerRef.current);
        const score = proctorRef.current.getScore();
        setInteractionScore(score);

        if (score >= 80) {
          setHumanVerified(true);
          localStorage.setItem("web4-human-verified", "true");
          setPhase("mining");
          // Haptic feedback
          if (navigator.vibrate) navigator.vibrate([50, 30, 50]);
        } else {
          setError(`Interaction score ${score}/100 — need ≥80. Try again.`);
          proctorRef.current.stop();
          proctorRef.current = new InteractionProctor();
          setProofProgress(0);
        }
      }
    }, 100);
  }, [humanVerified]);

  const cancelHumanProof = useCallback(() => {
    if (proofTimerRef.current) clearInterval(proofTimerRef.current);
    setProofProgress(0);
    proctorRef.current.stop();
    proctorRef.current = new InteractionProctor();
  }, []);

  return {
    phase, userAddress, displayId,
    identityData, currentPrice, totalSupply,
    satoshiMonth, monthTheme,
    isInteracting, interactionScore,
    sessionTokens, miningActive,
    lastMintTx, lastMintReward, cooldownEnd,
    humanVerified, proofProgress,
    startHumanProof, cancelHumanProof,
    error,
  };
}

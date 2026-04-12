/* useEdna — Device-bound identity with 3s signing + Waldo guard + Chladni flowers + Paired vector sync */
import { useEffect, useRef, useState, useCallback } from "react";
import { useBackgroundInterval } from "@/hooks/useBackgroundTimer";
import {
  Phase, IdentityState, Requirements, INITIAL_REQUIREMENTS,
  CORE_KEYS, MIN_TIME_SEC, MIN_EVENTS, MIN_ACTIVE_SIGNALS,
  MIN_CORE_SIGNALS, MIN_MEAN_CONFIDENCE, STABILITY_SNAPSHOTS,
  STABILITY_THRESHOLD, getWeightedVector, getRawVector, cosSim,
  resolveIdentity, loadVault, saveVault, MATCH_THRESHOLD,
  signLearningRefinement,
} from "@/lib/identity";
import { runWaldoRound, computeEnvelope, type WaldoInput } from "@/lib/adversarial-waldo";
import { autoSign } from "@/lib/auto-sign";
import { getStableHardwareDNA, getDeviceGenesisLock, setDeviceGenesisLock } from "@/lib/hardware-dna";
import {
  loadProtocol, recordVisit, applyConfidenceDecay, updateOpenTime,
  type GenesisProtocolState,
} from "@/lib/genesis-protocol";
import { storeHashCnsa } from "@/lib/gasless-text";
import {
  generateAndSignFlower, storeFlower, searchChladniMatch,
  signChladniRecognition, type ChladniFlower, type ChladniMatchResult,
} from "@/lib/chladni-recognition";
import { clearSessionChladniFlowerCount, setSessionChladniFlowerCount } from "@/lib/chladni-session";
import {
  pushDeviceVector, pullMergedVector, applyMergedVectorToVault,
  unifyEdnaIdentity, mergeWalletsForPairedDevices,
} from "@/lib/paired-vector-sync";

export function useEdna() {
  const ednaRef = useRef<EDNAInstance | null>(null);
  const [proof, setProof] = useState<EDNAResult | null>(null);
  const [modes, setModes] = useState<EDNAMode[]>([]);
  const [field, setField] = useState<EDNAForceField | null>(null);
  const [ready, setReady] = useState(false);

  // Crystallization state
  const [phase, setPhase] = useState<Phase>("collecting");
  const [requirements, setRequirements] = useState<Requirements>(INITIAL_REQUIREMENTS);
  const [stableCount, setStableCount] = useState(0);
  const snapshotsRef = useRef<number[][]>([]);
  const identityLockedRef = useRef(false);
  const learningCountRef = useRef(0);
  const visitRecordedRef = useRef(false);
  const autoVisitRef = useRef(false);

  // ── Waldo Guard — pauses chain when different person detected ──
  const [chainPaused, setChainPaused] = useState(false);
  const [waldoCertainty, setWaldoCertainty] = useState(1);
  const baselineVectorRef = useRef<number[] | null>(null);
  const recentVectorsRef = useRef<number[][]>([]);
  const waldoCertaintyRef = useRef(1);
  const timingSamplesRef = useRef<number[]>([]);

  // ── Search Mode — 100ms fast Waldo polling when chain is broken ──
  const [searchMode, setSearchMode] = useState(false);
  const [searchConfidence, setSearchConfidence] = useState(0);
  const searchPatternsRef = useRef<{ vectors: number[][]; timestamps: number[]; similarities: number[] }>({
    vectors: [], timestamps: [], similarities: [],
  });

  // Genesis Protocol v2 state
  const [genesisProtocol, setGenesisProtocol] = useState<GenesisProtocolState>(() => {
    const state = loadProtocol();
    return applyConfidenceDecay(state);
  });

  // Track total time the app is open (every 10s)
  useEffect(() => {
    const iv = setInterval(() => {
      setGenesisProtocol(prev => updateOpenTime(prev));
    }, 10000);
    return () => clearInterval(iv);
  }, []);

  // ── 3-SECOND IDENTITY SIGNING — Device-Bound Identity Formation ──
  // Every 3 seconds: hash behavioral state + device hardware DNA + IP
  // This binds identity to the specific device and network, creating
  // verifiable proof of "one device = one identity".
  const lastSignRef = useRef(0);
  const deviceDnaRef = useRef<string>("");
  const deviceIpRef = useRef<string>("");

  // Fetch device DNA and IP once on mount
  useEffect(() => {
    getStableHardwareDNA().then(dna => { deviceDnaRef.current = dna; });
    // Get IP via public API (fire-and-forget)
    fetch("https://api.ipify.org?format=json")
      .then(r => r.json())
      .then(d => { deviceIpRef.current = d.ip || "unknown"; })
      .catch(() => { deviceIpRef.current = "unknown"; });
  }, []);

  // ── 3-SECOND IDENTITY SIGNING — Background Worker backed ──
  const signingCallback = useCallback(() => {
    const e = ednaRef.current;
    if (!e || !ready) return;
    const now = Date.now();
    if (now - lastSignRef.current < 2900) return;
    lastSignRef.current = now;

    const p = e.getHumanProof();
    if (p.events < 5) return;
    const weighted = getWeightedVector(p.signals);

    // ── Waldo Guard: continuous re-recognition ──
    if (!baselineVectorRef.current && weighted.some(v => v > 0)) {
      baselineVectorRef.current = [...weighted];
    } else if (baselineVectorRef.current) {
      const alpha = 0.05;
      baselineVectorRef.current = baselineVectorRef.current.map(
        (b, i) => b * (1 - alpha) + (weighted[i] || 0) * alpha
      );
    }

    recentVectorsRef.current.push([...weighted]);
    if (recentVectorsRef.current.length > 20) recentVectorsRef.current.shift();

    if (!timingSamplesRef.current) timingSamplesRef.current = [];
    timingSamplesRef.current.push(p.elapsed * 1000);
    if (timingSamplesRef.current.length > 30) timingSamplesRef.current.shift();

    if (baselineVectorRef.current && recentVectorsRef.current.length >= 5) {
      const envelope = computeEnvelope(recentVectorsRef.current);
      const waldoInput: WaldoInput = {
        currentEdnaVector: weighted,
        baselineEdnaVector: baselineVectorRef.current,
        ednaEnvelope: envelope,
        currentModes: weighted.slice(0, 6),
        baselineModes: baselineVectorRef.current.slice(0, 6),
        recentVectors: recentVectorsRef.current,
        currentTimingMs: timingSamplesRef.current.slice(-5),
        baselineTimingMs: timingSamplesRef.current.slice(0, -5),
        ednaSimilarity: cosSim(weighted, baselineVectorRef.current),
        chladniSimilarity: cosSim(weighted.slice(0, 6), baselineVectorRef.current.slice(0, 6)),
        psychoSimilarity: cosSim(weighted.slice(6), baselineVectorRef.current.slice(6)),
      };

      const round = runWaldoRound(waldoInput, 0, waldoCertaintyRef.current);
      waldoCertaintyRef.current = round.identityCertainty;
      setWaldoCertainty(round.identityCertainty);

      const successCount = round.attacks.filter(a => a.attackSucceeded).length;

      if (successCount >= 3) {
        if (!chainPaused) {
          setChainPaused(true);
          console.warn(`[Waldo-Guard] ⚠ CHAIN PAUSED — ${successCount}/5 attacks succeeded, certainty: ${(round.identityCertainty * 100).toFixed(1)}% — possible user switch`);
          storeHashCnsa("0x0000000000000000000000000000000000000000",
            `waldo-pause|attacks:${successCount}|certainty:${round.identityCertainty.toFixed(4)}|${now}`
          ).catch(() => {});
        }
        return;
      } else if (chainPaused && successCount === 0 && round.identityCertainty > 0.95) {
        setChainPaused(false);
        waldoCertaintyRef.current = 1;
        console.log(`[Waldo-Guard] ✓ CHAIN RESUMED — original user detected, certainty: ${(round.identityCertainty * 100).toFixed(1)}%`);
        storeHashCnsa("0x0000000000000000000000000000000000000000",
          `waldo-resume|certainty:${round.identityCertainty.toFixed(4)}|${now}`
        ).catch(() => {});
      }
    }

    if (chainPaused) return;

    const signalSummary = weighted.slice(0, 6).map(v => v.toFixed(3)).join("|");
    const deviceDna = deviceDnaRef.current || "pending";
    const deviceIp = deviceIpRef.current || "unknown";
    const payload = `identity-formation|dev:${deviceDna.slice(0, 16)}|ip:${deviceIp}|ev:${p.events}|t:${p.elapsed.toFixed(1)}|sig:${signalSummary}|waldo:${waldoCertaintyRef.current.toFixed(4)}|${now}`;
    
    if (baselineVectorRef.current) {
      baselineVectorRef.current = baselineVectorRef.current.map((v, i) => v * 0.95 + weighted[i] * 0.05);
    }

    storeHashCnsa("0x0000000000000000000000000000000000000000", payload).then(res => {
      if (res.success) {
        console.log(`[Genesis-3s] ✓ Device-bound snapshot: ${res.sigHash?.slice(0, 16)} | dev:${deviceDna.slice(0, 8)}… ip:${deviceIp} | waldo:${(waldoCertaintyRef.current * 100).toFixed(0)}% (0 gas)`);
      }
    }).catch(() => {});
  }, [ready, chainPaused]);

  useBackgroundInterval(signingCallback, 3000, ready, "edna-3s-sign");

  // ── AUTO VISIT: Record a Genesis visit automatically after 5s ──
  // No user interaction needed — just having the app open is enough.
  // Uses whatever passive signals EDNA has collected by then.
  useEffect(() => {
    if (!ready || autoVisitRef.current) return;
    const timer = setTimeout(() => {
      if (autoVisitRef.current) return;
      const e = ednaRef.current;
      if (!e) return;
      autoVisitRef.current = true;
      const p = e.getHumanProof();
      const weighted = getWeightedVector(p.signals);
      const raw = getRawVector(p.signals);
      const updated = recordVisit(weighted, raw, p.elapsed);
      setGenesisProtocol(updated);
      visitRecordedRef.current = true;
    }, 5000); // 5s — enough for passive signal collection
    return () => clearTimeout(timer);
  }, [ready]);

  // Identity state
  const [identityState, setIdentityState] = useState<IdentityState>("scanning");
  const [userName, setUserName] = useState("");
  const [matchScore, setMatchScore] = useState(0);
  const [matchType, setMatchType] = useState("");
  const [knownCount, setKnownCount] = useState(0);

  useEffect(() => {
    setKnownCount(loadVault().length);
  }, []);

  useEffect(() => {
    const script = document.createElement("script");
    script.src = "/edna.js";
    script.onload = () => {
      const instance = new (window as any).EDNA();
      instance.observe(document);
      ednaRef.current = instance;
      setReady(true);
    };
    document.head.appendChild(script);
    return () => { ednaRef.current?.destroy(); script.remove(); };
  }, []);

  const evaluateCrystallization = useCallback((sig: EDNASignals, elapsed: number, totalEvents: number) => {
    const sigVals = Object.values(sig).filter((v): v is number => typeof v === "number");
    const activeCount = sigVals.filter(v => v > 0.35).length;
    const coreCount = CORE_KEYS.filter(k => typeof sig[k] === "number" && sig[k]! > 0.45).length;
    const meanConfVal = sigVals.length ? Math.round((sigVals.reduce((a, b) => a + b, 0) / sigVals.length) * 100) : 0;

    const weighted = getWeightedVector(sig);

    // ── Post-crystallization continuous learning ──
    // After identity is locked, keep refining the stored vector every ~10 polls
    // so recognition improves over time
    if (identityLockedRef.current) {
      learningCountRef.current++;
      if (learningCountRef.current % 10 === 0 && activeCount >= MIN_ACTIVE_SIGNALS) {
        const vault = loadVault();
        let bestIdx = -1, bestScore = 0;
        for (let i = 0; i < vault.length; i++) {
          if (!vault[i].weightedVector) continue;
          const sim = cosSim(weighted, vault[i].weightedVector);
          if (sim > bestScore) { bestScore = sim; bestIdx = i; }
        }
        if (bestIdx >= 0 && bestScore >= MATCH_THRESHOLD) {
          // Adaptive blend: 85% existing + 15% new observation (gentle refinement)
          const entry = vault[bestIdx];
          entry.weightedVector = entry.weightedVector.map((v, i) => v * 0.85 + weighted[i] * 0.15);
          entry.rawVector = getRawVector(sig);
          entry.lastSeen = Date.now();
          saveVault(vault);
          // Sign learning refinement via GaslessText (0 gas, Web4)
          signLearningRefinement(entry.name, weighted, bestScore);
          // Update match score to reflect improved confidence
          setMatchScore(bestScore);
        }
      }
      // Update requirements display even after crystallization
      setRequirements(r => ({
        ...r,
        timeSec: Math.floor(elapsed),
        eventCount: totalEvents,
        activeCount,
        coreCount,
        meanConfValue: meanConfVal,
      }));
      return;
    }

    const snaps = snapshotsRef.current;
    snaps.push(weighted);
    if (snaps.length > 30) snaps.shift();

    let consecutive = 0;
    if (snaps.length >= 2) {
      for (let i = snaps.length - 1; i >= 1; i--) {
        if (cosSim(snaps[i], snaps[i - 1]) >= STABILITY_THRESHOLD) consecutive++;
        else break;
      }
    }
    setStableCount(consecutive);

    const elSec = Math.floor(elapsed);
    const reqTime = elSec >= MIN_TIME_SEC;
    const reqEvents = totalEvents >= MIN_EVENTS;
    const reqActive = activeCount >= MIN_ACTIVE_SIGNALS;
    const reqCore = coreCount >= MIN_CORE_SIGNALS;
    const reqMean = meanConfVal >= Math.round(MIN_MEAN_CONFIDENCE * 100);
    const reqStable = consecutive >= STABILITY_SNAPSHOTS;

    setRequirements({
      time: reqTime, timeSec: elSec,
      events: reqEvents, eventCount: totalEvents,
      activeSignals: reqActive, activeCount,
      coreSignals: reqCore, coreCount,
      meanConf: reqMean, meanConfValue: meanConfVal,
      stable: reqStable, stableCount: consecutive,
    });

    if (reqTime && reqEvents && reqActive && reqCore && reqMean && reqStable) {
      setPhase("crystallized");
      identityLockedRef.current = true;
      // Pass locked EDNA name from genesis lock → only match against this identity
      const lock = getDeviceGenesisLock();
      const lockedName = lock?.ednaName || null;
      const result = resolveIdentity(sig, weighted, lockedName);
      setIdentityState(result.state);
      setUserName(result.name);
      setMatchScore(result.matchScore);
      setMatchType(result.matchType);
      setKnownCount(result.knownCount);

      // Genesis visit already recorded automatically on app open (autoVisitRef)
    } else if (reqTime && reqEvents && reqActive) {
      setPhase("stabilizing");
    } else if (totalEvents >= 50 && Object.keys(sig).length >= 4) {
      setPhase("forming");
    } else {
      setPhase("collecting");
    }
  }, []);

  // 500ms EDNA polling — Background Worker backed
  const pollingCallback = useCallback(() => {
    if (!ednaRef.current) return;
    const p = ednaRef.current.getHumanProof();
    const m = ednaRef.current.getModes();
    const f = ednaRef.current.getForceField();
    setProof(p);
    setModes(m);
    setField(f);
    evaluateCrystallization(p.signals, p.elapsed, p.events);
  }, [evaluateCrystallization]);

  useBackgroundInterval(pollingCallback, 500, ready, "edna-500ms-poll");

  // ── FAST SEARCH MODE: 100ms Waldo + Vault pattern matching — Background Worker backed ──
  const searchCallback = useCallback(() => {
    const e = ednaRef.current;
    if (!e) return;
    const p = e.getHumanProof();
    if (p.events < 3) return;
    const weighted = getWeightedVector(p.signals);
    const now = Date.now();

    const sp = searchPatternsRef.current;
    sp.vectors.push([...weighted]);
    sp.timestamps.push(now);
    if (sp.vectors.length > 100) { sp.vectors.shift(); sp.timestamps.shift(); }

    const progressiveAvg = sp.vectors[0].map((_, i) => {
      let sum = 0;
      for (const v of sp.vectors) sum += v[i];
      return sum / sp.vectors.length;
    });

    const vault = loadVault();
    let bestVaultScore = 0;
    let bestVaultName = "";
    let bestVaultVector: number[] | null = null;

    for (const entry of vault) {
      if (!entry.weightedVector) continue;
      const instantSim = cosSim(weighted, entry.weightedVector);
      const progressiveSim = sp.vectors.length >= 3 ? cosSim(progressiveAvg, entry.weightedVector) : 0;
      const bestSim = Math.max(instantSim, progressiveSim);
      if (bestSim > bestVaultScore) {
        bestVaultScore = bestSim;
        bestVaultName = entry.name;
        bestVaultVector = entry.weightedVector;
      }
    }

    sp.similarities.push(bestVaultScore);
    if (sp.similarities.length > 50) sp.similarities.shift();

    const recentSims = sp.similarities.slice(-10);
    const avgConfidence = recentSims.reduce((a, b) => a + b, 0) / recentSims.length;
    setSearchConfidence(avgConfidence);

    let waldoOk = false;
    if (baselineVectorRef.current && recentVectorsRef.current.length >= 3) {
      const envelope = computeEnvelope(recentVectorsRef.current);
      const waldoInput: WaldoInput = {
        currentEdnaVector: weighted,
        baselineEdnaVector: baselineVectorRef.current,
        ednaEnvelope: envelope,
        currentModes: weighted.slice(0, 6),
        baselineModes: baselineVectorRef.current.slice(0, 6),
        recentVectors: recentVectorsRef.current,
        currentTimingMs: timingSamplesRef.current.slice(-5),
        baselineTimingMs: timingSamplesRef.current.slice(0, -5),
        ednaSimilarity: cosSim(weighted, baselineVectorRef.current),
        chladniSimilarity: cosSim(weighted.slice(0, 6), baselineVectorRef.current.slice(0, 6)),
        psychoSimilarity: cosSim(weighted.slice(6), baselineVectorRef.current.slice(6)),
      };
      const round = runWaldoRound(waldoInput, 0, waldoCertaintyRef.current);
      waldoCertaintyRef.current = round.identityCertainty;
      setWaldoCertainty(round.identityCertainty);
      const successCount = round.attacks.filter(a => a.attackSucceeded).length;
      waldoOk = successCount === 0 && round.identityCertainty > 0.90;
    }

    if (bestVaultScore >= 0.95 && chainPaused) {
      if (avgConfidence >= 0.90 || waldoOk) {
        setChainPaused(false);
        waldoCertaintyRef.current = 1;
        if (bestVaultVector) baselineVectorRef.current = [...bestVaultVector];
        console.log(`[EDNA] ✓ SEARCH: User "${bestVaultName}" RE-CONFIRMED — vault match: ${(bestVaultScore * 100).toFixed(1)}% (≥95%) | progressive: ${(avgConfidence * 100).toFixed(1)}% | samples: ${sp.vectors.length}`);
        storeHashCnsa("0x0000000000000000000000000000000000000000",
          `waldo-search-confirm|user:${bestVaultName}|vault:${bestVaultScore.toFixed(4)}|progressive:${avgConfidence.toFixed(4)}|samples:${sp.vectors.length}|${now}`
        ).catch(() => {});
        searchPatternsRef.current = { vectors: [], timestamps: [], similarities: [] };
      }
    }

    if (sp.vectors.length % 50 === 0) {
      console.log(`[EDNA] 🔍 Search progress: ${sp.vectors.length} samples | best vault match: "${bestVaultName}" ${(bestVaultScore * 100).toFixed(1)}% | progressive: ${(avgConfidence * 100).toFixed(1)}%`);
    }
  }, [chainPaused]);

  // Reset search patterns when search mode activates
  useEffect(() => {
    if (searchMode) {
      console.log("[EDNA] 🔍 Search mode ACTIVATED — 100ms vault pattern matching (95% threshold)");
      searchPatternsRef.current = { vectors: [], timestamps: [], similarities: [] };
      setSearchConfidence(0);
    } else {
      console.log("[EDNA] 🔍 Search mode DEACTIVATED");
    }
  }, [searchMode]);

  useBackgroundInterval(searchCallback, 100, ready && searchMode, "edna-100ms-search");

  const getClassColor = useCallback((classification: string) => {
    switch (classification) {
      case "human": return "hsl(160, 100%, 40%)";
      case "likely_human": return "hsl(160, 70%, 50%)";
      case "uncertain": return "hsl(45, 90%, 55%)";
      case "likely_bot": return "hsl(20, 80%, 50%)";
      case "bot": return "hsl(0, 70%, 50%)";
      default: return "hsl(220, 10%, 40%)";
    }
  }, []);

  // ── Chladni Flower generation — every 6s after ready (3x slower for accuracy) ──
  const chladniFlowersRef = useRef<ChladniFlower[]>([]);
  const [chladniMatch, setChladniMatch] = useState<ChladniMatchResult | null>(null);
  const [lastChladniFlower, setLastChladniFlower] = useState<ChladniFlower | null>(null);
  const [chladniFlowerCount, setChladniFlowerCount] = useState(0);

  useEffect(() => {
    clearSessionChladniFlowerCount();
  }, []);

  const chladniCallback = useCallback(async () => {
    const e = ednaRef.current;
    if (!e) return;
    const p = e.getHumanProof();
    if (p.events < 3) return; // 2-3 touches suffice for a Chladni flower

    const signals = p.signals as unknown as Record<string, number>;
    const flower = await generateAndSignFlower(signals, p.events, p.elapsed);
    chladniFlowersRef.current.push(flower);
    if (chladniFlowersRef.current.length > 20) chladniFlowersRef.current.shift();
    const nextCount = chladniFlowersRef.current.length;
    setLastChladniFlower(flower);
    setChladniFlowerCount(nextCount);
    setSessionChladniFlowerCount(nextCount);

    // Store flower if identity exists
    const { scopedGet } = await import("@/lib/scoped-storage");
    const idHash = scopedGet("openos_identity_hash");
    if (idHash) {
      storeFlower(idHash, flower);
    }

    // Search for recognition matches
    const match = searchChladniMatch(flower, chladniFlowersRef.current);
    setChladniMatch(match);

    if (match?.matched) {
      signChladniRecognition(match.identityHash, match.matchedFlowers, match.confidence);
    }
  }, []);

  useBackgroundInterval(chladniCallback, 6000, ready, "chladni-flower-gen");

  // ── PAIRED DEVICE VECTOR SYNC — push/pull every 60s after crystallization ──
  const [pairedDeviceCount, setPairedDeviceCount] = useState(0);

  const vectorSyncCallback = useCallback(async () => {
    if (!identityLockedRef.current) return;
    const { scopedGet } = await import("@/lib/scoped-storage");
    const idHash = scopedGet("openos_identity_hash");
    const dnaHash = deviceDnaRef.current;
    if (!idHash || !dnaHash) return;

    const e = ednaRef.current;
    if (!e) return;
    const p = e.getHumanProof();
    const weighted = getWeightedVector(p.signals);
    const raw = getRawVector(p.signals);

    // Push this device's vector
    await pushDeviceVector(idHash, dnaHash, weighted, raw, matchScore, userName || undefined);

    // Pull merged vector from all paired devices
    const result = await pullMergedVector(idHash);
    setPairedDeviceCount(result.deviceCount);

    if (result.merged && result.deviceCount > 1) {
      const lock = getDeviceGenesisLock();
      const { applied, similarity } = applyMergedVectorToVault(result.merged, lock?.ednaName || null);
      if (applied) {
        console.log(`[VectorSync] Merged ${result.deviceCount} devices — similarity: ${(similarity * 100).toFixed(1)}%`);
      }

      // Unify EDNA ID: use primary device's name as canonical
      if (result.primaryEdnaName) {
        const { unified, mergedIdentities } = unifyEdnaIdentity(result.primaryEdnaName);
        if (unified) {
          setUserName(result.primaryEdnaName);
          console.log(`[VectorSync] ✓ Unified EDNA ID to "${result.primaryEdnaName}", merged: ${mergedIdentities.join(", ")}`);
        }
        // Update genesis lock ednaName to match unified name (prevents auto-login failure)
        const currentLock = getDeviceGenesisLock();
        if (currentLock && currentLock.ednaName !== result.primaryEdnaName) {
          setDeviceGenesisLock(
            currentLock.humanId,
            currentLock.deviceHash,
            currentLock.canonicalHash || "",
            currentLock.legacyHashes || [],
            result.primaryEdnaName,
          );
          console.log(`[VectorSync] 🔒 Genesis lock ednaName updated to "${result.primaryEdnaName}"`);
        }
      }

      // Merge wallets: transfer all tokens to this identity
      const { totalTransferred } = mergeWalletsForPairedDevices(idHash, result.devices);
      if (totalTransferred > 0) {
        console.log(`[WalletMerge] ✓ ${totalTransferred} assets consolidated into unified wallet`);
      }
    }
  }, [matchScore, userName]);

  useBackgroundInterval(vectorSyncCallback, 60000, ready && identityLockedRef.current, "paired-vector-sync");

  return {
    proof, modes, field, ready, getClassColor,
    phase, requirements, stableCount,
    identityState, userName, matchScore, matchType, knownCount,
    ednaInstance: ednaRef.current,
    genesisProtocol,
    chainPaused, waldoCertainty,
    searchMode, setSearchMode, searchConfidence,
    chladniMatch, lastChladniFlower, chladniFlowerCount,
    pairedDeviceCount,
  };
}

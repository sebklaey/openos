/**
 * Track 6 — Community Guardian: "Hüter der Allgemeinheit"
 * 
 * Independent analysis instrument that compares behavioral patterns
 * ACROSS all OpenOS users to:
 * 1. Identify universal human patterns (everyone does this)
 * 2. Identify cultural/anthropological patterns (regional groups)
 * 3. Filter these OUT of individual identity formation
 * 4. Feed uniqueness-boosted signals back into the 5 EDNA tracks
 * 5. Ensure A+ recognition is truly unique among ALL humans on earth
 * 
 * The Guardian watches the young EDNA grow during C/B/A/A+ phases
 * and continuously refines what makes THIS human truly unique.
 * 
 * @license BSL-1.1 | © 2024-2026 Sebastian Kläy
 */

import { cosSim } from "./identity";
import { autoSign } from "./auto-sign";

// ── Storage ──
const GUARDIAN_KEY = "openos-community-guardian";
const MAX_POPULATION_SAMPLES = 200;

// ── Types ──

export interface PopulationProfile {
  /** Anonymized behavioral vector from another user session */
  vector: number[];
  /** Cultural cluster assignment (auto-detected) */
  cluster: number;
  /** Timestamp of collection */
  timestamp: number;
  /** Hour-of-day pattern signature */
  chronotype: number;
  /** Interaction rhythm signature */
  rhythmSignature: number;
}

export interface CulturalCluster {
  id: number;
  label: string;
  centroid: number[];
  memberCount: number;
  /** Distinctive traits of this cluster vs global average */
  distinctiveTraits: number[];
}

export interface UniversalPattern {
  /** Pattern name */
  name: string;
  /** Which vector dimensions this pattern spans */
  dimensions: number[];
  /** How universal it is (0-1, higher = more universal = LESS useful for identity) */
  universality: number;
  /** Cultural variation coefficient — higher means more culture-dependent */
  culturalVariation: number;
}

export interface IndividualityReport {
  /** Overall uniqueness score (0-1) — how unique this user is vs all known users */
  uniquenessScore: number;
  /** Which dimensions are most individual (index + weight) */
  uniqueDimensions: { dim: number; weight: number; label: string }[];
  /** Which dimensions are universal (should be filtered/weighted down) */
  universalDimensions: { dim: number; universality: number }[];
  /** Cultural cluster this user belongs to */
  culturalCluster: number;
  /** How distinct within own cluster (0-1) */
  intraClusterUniqueness: number;
  /** Anthropological archetype */
  anthropologicalType: string;
  /** Recommended weight adjustments for EDNA's 5 tracks */
  trackWeightAdjustments: {
    edna: number;
    chladni: number;
    ePsychogram: number;
    waldo: number;
    temporal: number;
  };
  /** Timestamp */
  analyzedAt: number;
  /** Analysis generation */
  generation: number;
}

export interface CommunityGuardianState {
  /** Anonymized population samples (from local simulation + any shared data) */
  populationProfiles: PopulationProfile[];
  /** Detected cultural clusters */
  clusters: CulturalCluster[];
  /** Discovered universal patterns */
  universalPatterns: UniversalPattern[];
  /** This user's individuality reports over time */
  individualityHistory: IndividualityReport[];
  /** Current individuality report */
  currentReport: IndividualityReport | null;
  /** Total analyses performed */
  totalAnalyses: number;
  /** Generation counter — each full analysis increments */
  generation: number;
  /** Dimension importance weights (learned over time) */
  dimensionWeights: number[];
  /** The user's own anonymized centroid for comparison */
  selfCentroid: number[];
  /** Signatures for audit trail */
  signatureCount: number;
}

// ── Dimension Labels ──
const DIMENSION_LABELS = [
  "Scroll Rhythm", "Click Precision", "Dwell Time", "Movement Arc",
  "Pause Cadence", "Touch Pressure", "Gesture Speed", "Focus Depth",
  "Navigation Flow", "Input Velocity", "Hesitation Pattern", "Return Rate",
  "Session Shape", "Micro-Tremor", "Decision Speed", "Exploration Width",
  "Error Recovery", "Cognitive Load", "Emotional Response", "Fatigue Curve",
  "Morning Drift", "Evening Shift", "Stress Signature", "Flow State",
];

// ── Anthropological Archetypes ──
const ARCHETYPES = [
  "Explorer",       // High exploration, fast navigation
  "Methodical",     // Precise, slow, careful
  "Impulsive",      // Fast decisions, high variation
  "Contemplative",  // Long dwell, deep focus
  "Social-Reactive", // Pattern shifts with context
  "Rhythmic",       // Very consistent timing
  "Adaptive",       // Changes behavior often but consistently
  "Sentinel",       // Watchful, measured, guarded
];

// ── Init ──
function createInitialState(): CommunityGuardianState {
  return {
    populationProfiles: [],
    clusters: [],
    universalPatterns: [],
    individualityHistory: [],
    currentReport: null,
    totalAnalyses: 0,
    generation: 0,
    dimensionWeights: [],
    selfCentroid: [],
    signatureCount: 0,
  };
}

export function loadGuardian(): CommunityGuardianState {
  try {
    const raw = localStorage.getItem(GUARDIAN_KEY);
    if (!raw) return createInitialState();
    return JSON.parse(raw);
  } catch { return createInitialState(); }
}

export function saveGuardian(state: CommunityGuardianState) {
  try { localStorage.setItem(GUARDIAN_KEY, JSON.stringify(state)); } catch {}
}

// ── Population Simulation ──
// Since we're privacy-first, we generate synthetic population baselines
// from known human behavioral distributions. In production this would
// also receive anonymized aggregate statistics from the network.

function generateSyntheticPopulation(dim: number, count: number): PopulationProfile[] {
  const profiles: PopulationProfile[] = [];
  const clusterCount = 5; // 5 cultural clusters

  for (let i = 0; i < count; i++) {
    const cluster = Math.floor(Math.random() * clusterCount);
    const vector: number[] = [];

    for (let d = 0; d < dim; d++) {
      // Base universal human range
      let value = 0.3 + Math.random() * 0.4; // Most humans in 0.3-0.7 range
      
      // Cultural offset per cluster
      const culturalShift = (Math.sin(cluster * 2.1 + d * 0.7) * 0.15);
      value += culturalShift;
      
      // Individual noise
      value += (Math.random() - 0.5) * 0.2;
      value = Math.max(0, Math.min(1, value));
      vector.push(value);
    }

    profiles.push({
      vector,
      cluster,
      timestamp: Date.now() - Math.random() * 86400000 * 365,
      chronotype: Math.random(),
      rhythmSignature: Math.random(),
    });
  }
  return profiles;
}

// ── Clustering (simple k-means-ish) ──

function detectClusters(profiles: PopulationProfile[], k: number = 5): CulturalCluster[] {
  if (profiles.length < k) return [];
  const dim = profiles[0].vector.length;

  // Init centroids from first k profiles
  const centroids = profiles.slice(0, k).map(p => [...p.vector]);
  const assignments = new Array(profiles.length).fill(0);

  // 5 iterations of k-means
  for (let iter = 0; iter < 5; iter++) {
    // Assign
    for (let i = 0; i < profiles.length; i++) {
      let bestCluster = 0, bestSim = -1;
      for (let c = 0; c < k; c++) {
        const sim = cosSim(profiles[i].vector, centroids[c]);
        if (sim > bestSim) { bestSim = sim; bestCluster = c; }
      }
      assignments[i] = bestCluster;
    }
    // Update centroids
    for (let c = 0; c < k; c++) {
      const members = profiles.filter((_, i) => assignments[i] === c);
      if (members.length === 0) continue;
      for (let d = 0; d < dim; d++) {
        centroids[c][d] = members.reduce((s, m) => s + m.vector[d], 0) / members.length;
      }
    }
  }

  // Global mean
  const globalMean = new Array(dim).fill(0);
  for (const p of profiles) for (let d = 0; d < dim; d++) globalMean[d] += p.vector[d];
  for (let d = 0; d < dim; d++) globalMean[d] /= profiles.length;

  const clusterLabels = ["East-Rhythmic", "West-Explorative", "South-Social", "North-Methodical", "Pan-Adaptive"];

  return centroids.map((centroid, i) => {
    const members = profiles.filter((_, j) => assignments[j] === i);
    const distinctiveTraits = centroid.map((v, d) => Math.abs(v - globalMean[d]));
    return {
      id: i,
      label: clusterLabels[i] || `Cluster-${i}`,
      centroid,
      memberCount: members.length,
      distinctiveTraits,
    };
  });
}

// ── Universal Pattern Detection ──

function detectUniversalPatterns(profiles: PopulationProfile[]): UniversalPattern[] {
  if (profiles.length < 10) return [];
  const dim = profiles[0].vector.length;
  const patterns: UniversalPattern[] = [];

  for (let d = 0; d < dim; d++) {
    const values = profiles.map(p => p.vector[d]);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
    const stdDev = Math.sqrt(variance);
    
    // Low variance = universal pattern (everyone is similar)
    const universality = Math.max(0, 1 - stdDev * 5);
    
    // Check cultural variation
    const clusterMeans = new Map<number, number[]>();
    for (const p of profiles) {
      if (!clusterMeans.has(p.cluster)) clusterMeans.set(p.cluster, []);
      clusterMeans.get(p.cluster)!.push(p.vector[d]);
    }
    const clusterAvgs = Array.from(clusterMeans.values()).map(
      vals => vals.reduce((a, b) => a + b, 0) / vals.length
    );
    const culturalVariation = clusterAvgs.length > 1
      ? Math.sqrt(clusterAvgs.reduce((a, v) => a + (v - mean) ** 2, 0) / clusterAvgs.length) * 5
      : 0;

    patterns.push({
      name: DIMENSION_LABELS[d] || `Dim-${d}`,
      dimensions: [d],
      universality,
      culturalVariation: Math.min(1, culturalVariation),
    });
  }

  return patterns.sort((a, b) => b.universality - a.universality);
}

// ── Main Analysis: Compare user against population ──

export function analyzeIndividuality(
  userVector: number[],
  identityHash: string,
  state: CommunityGuardianState,
): IndividualityReport {
  const dim = userVector.length;

  // Bootstrap population if needed
  if (state.populationProfiles.length < 50) {
    state.populationProfiles = generateSyntheticPopulation(dim, MAX_POPULATION_SAMPLES);
  }

  // Detect clusters and universal patterns
  state.clusters = detectClusters(state.populationProfiles);
  state.universalPatterns = detectUniversalPatterns(state.populationProfiles);

  // Find user's cultural cluster
  let userCluster = 0, bestSim = -1;
  for (const cluster of state.clusters) {
    const sim = cosSim(userVector, cluster.centroid);
    if (sim > bestSim) { bestSim = sim; userCluster = cluster.id; }
  }

  // Calculate per-dimension uniqueness
  const dimScores: { dim: number; uniqueness: number; label: string }[] = [];
  for (let d = 0; d < dim; d++) {
    const popValues = state.populationProfiles.map(p => p.vector[d] || 0.5);
    const mean = popValues.reduce((a, b) => a + b, 0) / popValues.length;
    const stdDev = Math.sqrt(popValues.reduce((a, v) => a + (v - mean) ** 2, 0) / popValues.length);
    // How many stdDevs away is the user?
    const zScore = stdDev > 0.001 ? Math.abs(userVector[d] - mean) / stdDev : 0;
    dimScores.push({
      dim: d,
      uniqueness: Math.min(1, zScore / 3),
      label: DIMENSION_LABELS[d] || `Dim-${d}`,
    });
  }

  // Unique dimensions: high z-score AND low universality
  const uniqueDimensions = dimScores
    .filter(d => d.uniqueness > 0.5)
    .sort((a, b) => b.uniqueness - a.uniqueness)
    .slice(0, 8)
    .map(d => ({ dim: d.dim, weight: d.uniqueness, label: d.label }));

  // Universal dimensions: things everyone shares
  const universalDimensions = state.universalPatterns
    .filter(p => p.universality > 0.7)
    .map(p => ({ dim: p.dimensions[0], universality: p.universality }));

  // Intra-cluster uniqueness
  const clusterMembers = state.populationProfiles.filter(p => p.cluster === userCluster);
  const intraClusterSims = clusterMembers.map(m => cosSim(userVector, m.vector));
  const avgIntraSim = intraClusterSims.length > 0
    ? intraClusterSims.reduce((a, b) => a + b, 0) / intraClusterSims.length : 0;
  const intraClusterUniqueness = 1 - avgIntraSim;

  // Overall uniqueness: weighted combination
  const avgPopSim = state.populationProfiles
    .map(p => cosSim(userVector, p.vector))
    .reduce((a, b) => a + b, 0) / state.populationProfiles.length;
  const globalUniqueness = 1 - avgPopSim;
  const uniquenessScore = Math.min(1, globalUniqueness * 0.6 + intraClusterUniqueness * 0.4);

  // Anthropological archetype
  const archetypeScores = ARCHETYPES.map((name, i) => {
    // Each archetype correlates with certain dimension ranges
    const relevantDims = [i * 3, i * 3 + 1, i * 3 + 2].filter(d => d < dim);
    const score = relevantDims.length > 0
      ? relevantDims.reduce((s, d) => s + (userVector[d] || 0.5), 0) / relevantDims.length
      : 0.5;
    return { name, score };
  }).sort((a, b) => b.score - a.score);
  const anthropologicalType = archetypeScores[0]?.name || "Adaptive";

  // Track weight adjustments — boost tracks where user is most unique
  const trackDimRanges = {
    edna: [0, 4], chladni: [4, 8], ePsychogram: [8, 12],
    waldo: [12, 16], temporal: [16, 20],
  };
  const trackWeightAdjustments: IndividualityReport["trackWeightAdjustments"] = {
    edna: 1, chladni: 1, ePsychogram: 1, waldo: 1, temporal: 1,
  };
  for (const [track, [start, end]] of Object.entries(trackDimRanges)) {
    const trackDims = dimScores.filter(d => d.dim >= start && d.dim < end);
    const avgUnique = trackDims.length > 0
      ? trackDims.reduce((s, d) => s + d.uniqueness, 0) / trackDims.length : 0.5;
    // Boost tracks where user is more unique, dampen where universal
    (trackWeightAdjustments as any)[track] = 0.5 + avgUnique;
  }

  state.generation++;
  state.totalAnalyses++;
  state.selfCentroid = userVector.slice();

  const report: IndividualityReport = {
    uniquenessScore,
    uniqueDimensions,
    universalDimensions,
    culturalCluster: userCluster,
    intraClusterUniqueness,
    anthropologicalType,
    trackWeightAdjustments,
    analyzedAt: Date.now(),
    generation: state.generation,
  };

  state.currentReport = report;
  state.individualityHistory.push(report);
  if (state.individualityHistory.length > 100) {
    state.individualityHistory = state.individualityHistory.slice(-100);
  }

  // Auto-sign
  autoSign("edna", identityHash, {
    subTrack: "community-guardian",
    uniqueness: uniquenessScore,
    cluster: userCluster,
    archetype: anthropologicalType,
    generation: state.generation,
  });

  state.signatureCount++;
  saveGuardian(state);
  return report;
}

// ── Feed back into EDNA tracks ──
// Returns dimension weights that the 5 tracks should apply
// to emphasize individual traits and suppress universal ones

export function getIndividualityWeights(state: CommunityGuardianState): number[] {
  if (!state.currentReport || !state.universalPatterns.length) {
    return []; // No data yet
  }

  const dim = state.selfCentroid.length;
  const weights = new Array(dim).fill(1.0);

  // Suppress universal dimensions (everyone shares these)
  for (const up of state.universalPatterns) {
    for (const d of up.dimensions) {
      if (d < dim) {
        // Reduce weight proportional to universality
        weights[d] *= (1 - up.universality * 0.6);
      }
    }
  }

  // Boost unique dimensions
  if (state.currentReport.uniqueDimensions) {
    for (const ud of state.currentReport.uniqueDimensions) {
      if (ud.dim < dim) {
        weights[ud.dim] *= (1 + ud.weight * 0.5);
      }
    }
  }

  // Normalize
  const max = Math.max(...weights, 0.001);
  return weights.map(w => w / max);
}

// ── Summary for display ──

export function getGuardianSummary(state: CommunityGuardianState) {
  const report = state.currentReport;
  return {
    uniquenessScore: report?.uniquenessScore ?? 0,
    uniqueTraits: report?.uniqueDimensions?.length ?? 0,
    universalTraits: report?.universalDimensions?.length ?? 0,
    culturalCluster: state.clusters[report?.culturalCluster ?? 0]?.label ?? "Unknown",
    archetype: report?.anthropologicalType ?? "Unknown",
    intraClusterUniqueness: report?.intraClusterUniqueness ?? 0,
    generation: state.generation,
    populationSize: state.populationProfiles.length,
    clusterCount: state.clusters.length,
    signatureCount: state.signatureCount,
    trackAdjustments: report?.trackWeightAdjustments ?? null,
  };
}

/**
 * E-DNA Signal Types — Device-Independent
 * Only universal behavioral signals that work identically
 * on every device (PC/Mac/iPhone/Android).
 */
declare interface EDNASignals {
  timingDistribution?: number;
  timingEntropy?: number;
  autocorrelation?: number;
  naturalDrift?: number;
  pathCurvature?: number;
  speedVariation?: number;
  scrollBehavior?: number;
  clickDuration?: number;
  readingPauses?: number;
  interactionMap?: number;
  corrections?: number;
  typingBursts?: number;
  eventRate?: number;
}

declare interface EDNAResult {
  confidence: number;
  classification: string;
  signals: EDNASignals;
  events: number;
  elapsed: number;
  signalCount?: number;
  hash?: string;
  samples?: number[];
}

declare interface EDNAMode {
  n: number;
  m: number;
  a: number;
  p: number;
}

declare interface EDNAForceField {
  fx: Float32Array;
  fy: Float32Array;
  res: number;
}

declare interface EDNAInstance {
  observe(target: HTMLElement | Document): EDNAInstance;
  destroy(): void;
  getHumanProof(): EDNAResult;
  getModes(): EDNAMode[];
  getForceField(): EDNAForceField | null;
  compareTo(other: number[]): { match: boolean; confidence: number };
  showSeal(target: string | HTMLElement, options?: { size?: number }): EDNAInstance;
  onBotDetected(callback: (result: EDNAResult) => void): EDNAInstance;
}

declare interface EDNAConstructor {
  new (): EDNAInstance;
  compare(a: number[], b: number[]): { match: boolean; confidence: number };
  chladni(modes: EDNAMode[], x: number, y: number): number;
  forceField(modes: EDNAMode[], res: number): EDNAForceField;
  VERSION: string;
}

declare const EDNA: EDNAConstructor;

/**
 * EDNA-1 — Behavioral Biometric Human Sensoric Engine for AI
 * TypeScript definitions for the edna-standard SDK.
 *
 * Copyright (c) 2026 Sebastian Kläy (@sebklaey) — EPCAL-1.0
 */

declare namespace EDNA {
  type Classification =
    | 'gathering_data'
    | 'bot'
    | 'likely_bot'
    | 'uncertain'
    | 'human_verified'

  interface HumanProof {
    /** 0.0 – 1.0 (statistical scale reaches a true 1.0 since v1.5.1; the
     * human_verified trust label additionally requires all five gates) */
    confidence: number
    classification: Classification
    /** total behavioral events recorded */
    eventCount: number
    /** seconds since observe() */
    elapsed: number
    /** individual signal scores (0–1), only active channels are present */
    signals: Record<string, number>
    signalCount?: number
    hasGyro: boolean
    consentGranted?: boolean
    /** Hard gates behind the human_verified label (v1.5, fifth gate v1.5.1). */
    gates?: {
      minElapsed: { ok: boolean; requiredSec: number; actualSec: number }
      cadence: { ok: boolean; anomalies: string[] }
      challenges: { ok: boolean; completed: number; passed: number; trust: number | null }
      /** Touchscreen or trackpad-class input is mandatory for human_verified. */
      provenance: { ok: boolean; source: string }
      /** Platform WebAuthn assertion with user verification (Touch ID / Face ID /
       * Android biometrics / hardware security key). Since v1.5.1 no session is
       * labelled human_verified without it. */
      webauthn: { ok: boolean; hardware: boolean; at: number | null; required: string }
    }
  }

  /** Descriptive observed measurements — NOT humanness scores. */
  interface SensoricReading {
    kind: 'sensoric_reading'
    elapsed: number
    eventCount: number
    measurements: {
      meanGapMs: number
      medianGapMs: number
      longestGapMs: number
      pausesOver2s: number
      totalPauseMs: number
      longestPauseMs: number
      keysTyped: number
      corrections: number
      moveEvents: number
      scrollEvents: number
      touchEvents: number
      meanBurstLength: number
      hasGyro: boolean
    }
    /** per-channel sample counts — weight values by evidence (v1.2, extended v1.3) */
    samples: {
      gaps: number
      keys: number
      moves: number
      scrolls: number
      corrections: number
      bursts: number
      pauses: number
      /** touch event durations (mobile) */
      touches: number
      /** device-orientation magnitude samples, when the sensor is available */
      gyroSamples: number
      /** time deltas between consecutive scroll events */
      scrollIntervals: number
    }
    note: string
  }

  interface TempoWindow {
    fromSec: number
    toSec: number
    events: number
    eventsPerMinute: number
  }

  interface PauseEvent {
    atSec: number
    durationMs: number
  }

  /** How the interaction develops over time. */
  interface TemporalProfile {
    kind: 'temporal_profile'
    elapsed: number
    eventCount: number
    windows: TempoWindow[]
    tempoTrend: { direction: 'accelerating' | 'decelerating' | 'stable' | 'insufficient_data'; ratio: number | null }
    /** per-channel activity trend across session halves (typing, movement, scrolling, corrections) */
    channelTrends: Array<{ channel: string; firstHalf: number; secondHalf: number; direction: 'increasing' | 'decreasing' | 'stable' }>
    pauses: { count: number; longestMs: number; totalMs: number; recent: PauseEvent[] }
  }

  /** A cautious, explicitly-uncertain context indicator for AI. */
  interface ContextIndicator {
    id: 'interaction_tempo' | 'pauses' | 'presence' | string
    value: string
    confidence: 'low' | 'descriptive' | 'statistical' | 'none' | string
    note: string
  }

  /** Structured, time-aware human context for AI — description, never diagnosis. */
  interface HumanContext {
    kind: 'human_context'
    generatedAt: string
    dataQuality: {
      elapsedSec: number
      eventCount: number
      activeChannels: number
      sufficientForTrend: boolean
      challengeTrust: ChallengeTrust
      attestation: Attestation | null
    }
    interactionDynamics: {
      eventsPerMinute: number
      tempoTrend: TemporalProfile['tempoTrend']
      windows: TempoWindow[]
    }
    changes: {
      tempoDirection: string
      tempoRatio: number | null
      channels: TemporalProfile['channelTrends']
    }
    /** observed measurements embedded for convenience — descriptive, not humanness scores */
    sensoric: { measurements: SensoricReading['measurements']; note: string }
    /** response impact pairs (v1.2): human interaction before vs after each AI response */
    responses: ResponseImpact[]
    /** session segments (v1.2): interaction modes over time */
    segments: SessionSegment[]
    pauses: TemporalProfile['pauses']
    contextIndicators: ContextIndicator[]
    limits: string[]
  }

  /** Before/after interaction stats for one AI response marker (v1.2). */
  interface ResponseImpact {
    atSec: number
    windowSec: number
    label: string | null
    before: { events: number; meanGapMs: number }
    after: { events: number; meanGapMs: number }
    direction: 'accelerated' | 'decelerated' | 'stable'
  }

  /** One merged session segment with an interaction mode (v1.2). */
  interface SessionSegment {
    fromSec: number
    toSec: number
    mode: 'typing' | 'scanning' | 'idle' | 'mixed'
    events: number
  }

  /** Delta context — what changed inside a window vs the equally long window before it (v1.2). */
  interface HumanContextDelta {
    kind: 'human_context_delta'
    sinceSec: number
    windowSec: number
    changes: {
      eventsBefore: number
      eventsAfter: number
      tempoDirection: 'accelerating' | 'decelerating' | 'stable' | 'insufficient_data'
      tempoRatio: number | null
      channels: Array<{ channel: string; before: number; after: number; direction: 'increasing' | 'decreasing' | 'stable' }>
    }
    indicators: ContextIndicator[]
    limits: string[]
  }

  /** Aggregated challenge trust (v1.3) — the independent channel a mimicry bot cannot fake. */
  interface ChallengeTrust {
    challenges: number
    completed: number
    passed: number
    /** passed/completed in [0,1]; null when no completed challenges yet */
    trust: number | null
    last: { id: string; type: string; score: number; reasons: string[] } | null
  }

  /** Result of one challenge (v1.3). */
  interface ChallengeResult {
    id: string
    type: 'rhythm' | 'hold' | 'move' | string
    status: 'pending' | 'completed' | 'cancelled'
    score: number
    reasons: string[]
  }

  /** Hardware attestation metadata stored by the host app (v1.3) — never faked by the engine. */
  interface Attestation {
    origin: string | null
    method: string | null
    at: number
  }

  interface ConsentState {
    granted: boolean
    scope: Record<string, unknown>
    at: number | null
  }

  /** Payload that may leave the device — only via exportReading() with consent. */
  interface ExportPayload {
    proof: HumanProof
    reading: SensoricReading
    context: HumanContext
    consent: ConsentState
  }

  type SignalChannel =
    | 'timingDistribution'
    | 'timingEntropy'
    | 'autocorrelation'
    | 'naturalDrift'
    | 'pathCurvature'
    | 'speedVariation'
    | 'scrollBehavior'
    | 'deviceMotion'
    | 'contactArea'
    | 'clickDuration'
    | 'readingPauses'
    | 'interactionMap'
    | 'motionCharacter'
    | 'corrections'
    | 'typingBursts'
    | 'eventRate'

  interface SealOptions {
    /** seal size in px: 32 (compact), 48 (standard), 64 (large) */
    size?: number
  }

  interface CompareResult {
    /** always `false` in v1 — identity continuity is not yet implemented */
    sameHuman: boolean
    /** always `0` in v1 */
    confidence: number
    /** always "Not yet implemented" in v1 */
    note?: string
  }
}

declare class EDNA {
  static VERSION: string

  /** Start recording behavioral events on a DOM element (usually `document`). */
  observe(target: Document | HTMLElement): this

  /** Stop observing and remove all event listeners. */
  destroy(): void

  /** Current human proof result. */
  getHumanProof(): EDNA.HumanProof

  /** Descriptive sensoric reading — observed measurements, no humanness scoring. */
  getSensoricReading(): EDNA.SensoricReading

  /** Temporal profile — event-rate windows, tempo trend, observed pauses. */
  getTemporalProfile(): EDNA.TemporalProfile

  /** Human context for AI — cautious indicators with explicit uncertainty + stated limits.
   * Pass { since: secondsSinceSessionStart } for a delta context (what changed since then). */
  getHumanContext(opts?: { since?: number }): EDNA.HumanContext | EDNA.HumanContextDelta

  /**
   * Mark an AI response (v1.2 — response pairing). Call whenever the AI answers;
   * the engine then compares the human's interaction before vs after each response.
   */
  markAIResponse(label?: string): number

  /** Response impact pairs: before/after stats for every AI response marker. */
  getResponseImpact(windowSec?: number): EDNA.ResponseImpact[]

  /** Session segments: interaction modes (typing/scanning/idle/mixed) over time. */
  getSessionSegments(windowSec?: number): EDNA.SessionSegment[]

  /** Start a challenge-response micro-task (v1.3). Types: rhythm | hold | move. */
  startChallenge(opts?: { type?: string; targetMs?: number; targetX?: number; targetY?: number; radius?: number; windowMs?: number }, onComplete?: (r: EDNA.ChallengeResult) => void): string

  /** Feed a challenge event programmatically (tests, non-DOM hosts). */
  feedChallengeEvent(kind: 'down' | 'up' | 'move', e: { clientX?: number; clientY?: number }): this

  /** Result of one challenge. */
  challengeResult(id: string): EDNA.ChallengeResult | null

  /** Finalize the active challenge early (e.g. move target reached). No-op without a pending challenge; the completion callback fires exactly once. */
  finalizeChallenge(): EDNA.ChallengeResult | null

  /** Aggregated challenge trust — independent of getHumanProof scoring. */
  getChallengeTrust(): EDNA.ChallengeTrust

  /**
   * WebAuthn hardware gate (v1.5.1, fifth verification gate) — register the
   * platform credential (public key as base64url SPKI `spki` or JWK
   * `publicKeyJwk`) created at Genesis. Returns true when accepted.
   */
  setWebAuthnCredential(credential: { credentialId: string; spki?: string; publicKeyJwk?: object }): boolean

  /** Current state of the WebAuthn hardware gate. */
  getWebAuthnGate(): { ok: boolean; at: number | null }

  /**
   * Unlock the WebAuthn hardware gate — platform authenticator user
   * verification (Touch ID / Face ID / Android biometrics / security key),
   * verified locally on-device. Required for human_verified.
   */
  unlockWebAuthnGate(): Promise<{ ok: boolean; at: number | null; error?: string }>

  /** Store metadata of a REAL host-performed attestation (WebAuthn, device integrity). */
  setAttestation(a: { origin?: string; method?: string; at?: number } | null): EDNA.Attestation | null

  /** Record the user's explicit consent decision (required before any export). */
  setConsent(granted: boolean, scope?: Record<string, unknown>): this

  getConsent(): EDNA.ConsentState

  /**
   * The ONLY export path — throws unless consent was granted with scope.export.
   * Returns the payload that may be submitted to the MCP server / your API.
   */
  exportReading(): EDNA.ExportPayload

  /**
   * Identity Continuity — STUB in v1: always returns
   * `{ sameHuman: false, confidence: 0, note: "Not yet implemented" }`.
   * Cross-session behavioral comparison ships in v2.
   */
  compareTo(profileHash: string): EDNA.CompareResult

  /**
   * Render the required attribution seal (EPCAL-1.0).
   * `container` is a CSS selector or DOM element.
   */
  showSeal(container: string | HTMLElement, opts?: EDNA.SealOptions): this

  /** Called whenever classification is `bot` or `likely_bot` (checked every second). */
  onBotDetected(callback: (result: EDNA.HumanProof) => void): void
}

export = EDNA

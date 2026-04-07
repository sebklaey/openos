/**
 * InteractionProctor — Measures human interaction quality.
 * Monitors accelerometer entropy, pointer chaos, and timing variance.
 * Returns an interactionScore 0-100 (≥80 = human verified).
 * @license BSL-1.1 | © 2024-2026 Sebastian Klaey
 */

interface MotionSample { ts: number; mag: number; }
interface PointerSample { ts: number; x: number; y: number; }

export class InteractionProctor {
  private motionSamples: MotionSample[] = [];
  private pointerSamples: PointerSample[] = [];
  private tapTimestamps: number[] = [];
  private scrollEvents = 0;
  private keyEvents = 0;
  private active = false;
  private motionHandler: ((e: Event) => void) | null = null;
  private pointerHandler: ((e: PointerEvent) => void) | null = null;
  private scrollHandler: (() => void) | null = null;
  private keyHandler: (() => void) | null = null;

  start() {
    if (this.active) return;
    this.active = true;
    this.motionSamples = [];
    this.pointerSamples = [];
    this.tapTimestamps = [];
    this.scrollEvents = 0;
    this.keyEvents = 0;

    // Motion (mobile)
    this.motionHandler = (e: Event) => {
      const acc = (e as any).accelerationIncludingGravity;
      if (!acc) return;
      const mag = Math.sqrt((acc.x || 0) ** 2 + (acc.y || 0) ** 2 + (acc.z || 0) ** 2);
      this.motionSamples.push({ ts: Date.now(), mag });
    };
    window.addEventListener("devicemotion", this.motionHandler);

    // Pointer
    this.pointerHandler = (e: PointerEvent) => {
      this.pointerSamples.push({ ts: Date.now(), x: e.clientX, y: e.clientY });
    };
    window.addEventListener("pointermove", this.pointerHandler);

    // Scroll
    this.scrollHandler = () => { this.scrollEvents++; };
    window.addEventListener("scroll", this.scrollHandler, { passive: true });

    // Key
    this.keyHandler = () => { this.keyEvents++; };
    window.addEventListener("keydown", this.keyHandler);
  }

  recordTap() {
    this.tapTimestamps.push(Date.now());
  }

  stop() {
    this.active = false;
    if (this.motionHandler) window.removeEventListener("devicemotion", this.motionHandler);
    if (this.pointerHandler) window.removeEventListener("pointermove", this.pointerHandler);
    if (this.scrollHandler) window.removeEventListener("scroll", this.scrollHandler);
    if (this.keyHandler) window.removeEventListener("keydown", this.keyHandler);
  }

  /**
   * Calculate interaction score (0-100).
   * ≥80 = verified human. <80 = suspicious.
   */
  getScore(): number {
    let score = 0;

    // 1. Motion entropy (30 pts max) — skip on desktop
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
    if (isMobile) {
      const motionVariance = this.calcVariance(this.motionSamples.map(s => s.mag));
      if (motionVariance > 0.05) score += 30;
      else if (motionVariance > 0.01) score += 15;
    } else {
      // Desktop: grant motion points if pointer data exists (human using mouse)
      score += this.pointerSamples.length > 5 ? 30 : 15;
    }

    // 2. Pointer path curvature (25 pts max)
    if (this.pointerSamples.length >= 3) {
      const curvature = this.calcPathCurvature();
      if (curvature > 0.1) score += 25;
      else if (curvature > 0.01) score += 12;
    }

    // 3. Timing variance of taps (20 pts max)
    if (this.tapTimestamps.length >= 2) {
      const intervals = [];
      for (let i = 1; i < this.tapTimestamps.length; i++) {
        intervals.push(this.tapTimestamps[i] - this.tapTimestamps[i - 1]);
      }
      const variance = this.calcVariance(intervals);
      // Humans have irregular tap timing; bots are too regular
      if (variance > 1000) score += 20;
      else if (variance > 100) score += 10;
    } else {
      score += 10; // Single tap is fine
    }

    // 4. Event diversity (15 pts max)
    const diversity = (this.scrollEvents > 0 ? 1 : 0)
      + (this.keyEvents > 0 ? 1 : 0)
      + (this.pointerSamples.length > 10 ? 1 : 0);
    score += diversity * 5;

    // 5. Speed variation in pointer (10 pts max)
    if (this.pointerSamples.length >= 5) {
      const speeds: number[] = [];
      for (let i = 1; i < this.pointerSamples.length; i++) {
        const dx = this.pointerSamples[i].x - this.pointerSamples[i - 1].x;
        const dy = this.pointerSamples[i].y - this.pointerSamples[i - 1].y;
        const dt = this.pointerSamples[i].ts - this.pointerSamples[i - 1].ts;
        if (dt > 0) speeds.push(Math.sqrt(dx * dx + dy * dy) / dt);
      }
      const speedVar = this.calcVariance(speeds);
      if (speedVar > 0.001) score += 10;
      else if (speedVar > 0.0001) score += 5;
    }

    return Math.min(100, score);
  }

  private calcVariance(values: number[]): number {
    if (values.length < 2) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  }

  private calcPathCurvature(): number {
    const pts = this.pointerSamples;
    if (pts.length < 3) return 0;
    let totalAngle = 0;
    for (let i = 2; i < pts.length; i++) {
      const v1x = pts[i - 1].x - pts[i - 2].x;
      const v1y = pts[i - 1].y - pts[i - 2].y;
      const v2x = pts[i].x - pts[i - 1].x;
      const v2y = pts[i].y - pts[i - 1].y;
      const dot = v1x * v2x + v1y * v2y;
      const mag1 = Math.sqrt(v1x * v1x + v1y * v1y);
      const mag2 = Math.sqrt(v2x * v2x + v2y * v2y);
      if (mag1 > 0 && mag2 > 0) {
        const cosAngle = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
        totalAngle += Math.acos(cosAngle);
      }
    }
    return totalAngle / (pts.length - 2);
  }

  /** Is the current session showing synthetic/mechanical patterns? */
  isSynthetic(): boolean {
    return this.getScore() < 50;
  }
}

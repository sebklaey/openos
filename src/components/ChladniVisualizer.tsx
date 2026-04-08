import { useRef, useEffect } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  s: number;
  b: number;
}

interface Props {
  modes: EDNAMode[];
  field: EDNAForceField | null;
  confidence: number;
  size?: number;
  /** When true, modes evolve continuously based on behavioral DNA */
  isRecognized?: boolean;
  /** Identity hash to seed unique evolution pattern */
  identityHash?: string;
}

/** Seed a pseudo-random from identity hash */
function hashSeed(hash: string): number {
  let h = 0;
  for (let i = 0; i < hash.length; i++) {
    h = ((h << 5) - h + hash.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function chladni(modes: { n: number; m: number; a: number; p: number }[], x: number, y: number): number {
  let s = 0;
  for (const { n, m, a, p } of modes) {
    s += (Math.cos(n * x + p) * Math.cos(m * y) - Math.cos(m * x) * Math.cos(n * y + p)) * a;
  }
  return s;
}

function buildForceField(modes: { n: number; m: number; a: number; p: number }[], res: number) {
  const fx = new Float32Array(res * res);
  const fy = new Float32Array(res * res);
  const step = Math.PI * 2 / res;

  for (let iy = 0; iy < res; iy++) {
    for (let ix = 0; ix < res; ix++) {
      const idx = iy * res + ix;
      const v = chladni(modes, ix * step, iy * step);
      const vxp = chladni(modes, (ix + 1) * step, iy * step);
      const vxm = chladni(modes, (ix - 1) * step, iy * step);
      const vyp = chladni(modes, ix * step, (iy + 1) * step);
      const vym = chladni(modes, ix * step, (iy - 1) * step);
      fx[idx] = -(v * (vxp - vxm));
      fy[idx] = -(v * (vyp - vym));
    }
  }
  return { fx, fy, res };
}

/**
 * Generate evolving Chladni modes that slowly morph over time,
 * seeded by the user's identity hash for unique patterns.
 */
function evolveModes(
  baseModes: { n: number; m: number; a: number; p: number }[],
  time: number,
  seed: number
): { n: number; m: number; a: number; p: number }[] {
  if (baseModes.length === 0) return baseModes;

  // Create 6-8 evolving harmonic layers from base modes
  const evolved: { n: number; m: number; a: number; p: number }[] = [];
  const count = Math.max(baseModes.length, 6);

  for (let i = 0; i < count; i++) {
    const base = baseModes[i % baseModes.length];
    // Each mode gets unique phase offsets from identity seed
    const seedOffset = ((seed * (i + 1) * 7919) % 10000) / 10000;
    const rate1 = 0.03 + seedOffset * 0.04; // Very slow drift
    const rate2 = 0.017 + ((seed * (i + 3)) % 1000) / 1000 * 0.03;
    const rate3 = 0.011 + ((seed * (i + 7)) % 1000) / 1000 * 0.02;

    // Smoothly morph n and m with sinusoidal modulation
    const nMod = Math.sin(time * rate1 + seedOffset * Math.PI * 2) * 1.5;
    const mMod = Math.cos(time * rate2 + seedOffset * Math.PI * 3) * 1.5;

    // Phase drifts continuously — this creates the "breathing" flower effect
    const phaseDrift = time * rate3 + Math.sin(time * rate1 * 0.5) * 0.8;

    // Amplitude breathes gently
    const ampBreath = 0.7 + Math.sin(time * rate2 * 0.7 + i) * 0.3;

    evolved.push({
      n: base.n + nMod,
      m: base.m + mMod,
      a: base.a * ampBreath,
      p: base.p + phaseDrift,
    });
  }

  // Add two extra "bloom" harmonics that create flower-like symmetry
  const bloomTime1 = time * 0.023;
  const bloomTime2 = time * 0.019;
  evolved.push({
    n: 3 + Math.sin(bloomTime1) * 2,
    m: 3 + Math.cos(bloomTime1 * 1.3) * 2,
    a: 0.4 + Math.sin(bloomTime2) * 0.2,
    p: bloomTime1 * 0.7,
  });
  evolved.push({
    n: 5 + Math.cos(bloomTime2 * 0.8) * 1.5,
    m: 5 + Math.sin(bloomTime2 * 1.1) * 1.5,
    a: 0.3 + Math.cos(bloomTime1 * 0.6) * 0.15,
    p: bloomTime2 * 0.5 + Math.PI,
  });

  return evolved;
}

export default function ChladniVisualizer({
  modes, field, confidence, size = 280,
  isRecognized = false, identityHash = "",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef<number>(0);
  const forceFieldRef = useRef<{ fx: Float32Array; fy: Float32Array; res: number } | null>(null);
  const timeRef = useRef(0);
  const lastModesRef = useRef(modes);
  const seedRef = useRef(0);

  // Compute seed from identity hash
  useEffect(() => {
    if (identityHash) {
      seedRef.current = hashSeed(identityHash);
    }
  }, [identityHash]);

  // Keep latest modes
  useEffect(() => {
    lastModesRef.current = modes;
  }, [modes]);

  // Init particles
  useEffect(() => {
    const count = isRecognized ? 2200 : 1500; // More particles when recognized for richer pattern
    const p: Particle[] = [];
    for (let i = 0; i < count; i++) {
      p.push({
        x: Math.random(),
        y: Math.random(),
        vx: 0,
        vy: 0,
        s: 1 + Math.random() * 1.5,
        b: 0.4 + Math.random() * 0.6,
      });
    }
    particlesRef.current = p;
  }, [isRecognized]);

  // Rebuild force field when modes change (static mode)
  useEffect(() => {
    if (!isRecognized && modes.length > 0) {
      forceFieldRef.current = buildForceField(modes, 64);
    }
  }, [modes, isRecognized]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const bgColor = isRecognized
      ? "hsl(220, 30%, 4%)"
      : "hsl(250, 40%, 5%)";
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);

    let running = true;
    let lastTime = performance.now();
    // Rebuild force field every N frames when recognized (evolving)
    let fieldRebuildCounter = 0;

    const loop = (now: number) => {
      if (!running) return;

      const dt = (now - lastTime) / 1000;
      lastTime = now;
      timeRef.current += dt;

      const pp = particlesRef.current;
      const baseModes = lastModesRef.current;

      if (!pp.length || baseModes.length === 0) {
        frameRef.current = requestAnimationFrame(loop);
        return;
      }

      // In recognized mode: evolve the force field continuously
      if (isRecognized) {
        fieldRebuildCounter++;
        // Rebuild every 3 frames (~10 Hz at 30fps) for smooth evolution
        if (fieldRebuildCounter >= 3) {
          fieldRebuildCounter = 0;
          const evolved = evolveModes(baseModes, timeRef.current, seedRef.current);
          forceFieldRef.current = buildForceField(evolved, 64);
        }
      }

      const ff = forceFieldRef.current;
      if (!ff) {
        frameRef.current = requestAnimationFrame(loop);
        return;
      }

      const res = ff.res;
      // In recognized mode: stronger forces, more dynamic
      const forceScale = isRecognized ? 0.00025 : 0.00015;
      const vibration = isRecognized ? 0.00015 : 0.0002;
      const damping = isRecognized ? 0.85 : 0.88;

      for (const p of pp) {
        const gx = Math.floor(p.x * res) % res;
        const gy = Math.floor(p.y * res) % res;
        const gi = ((gy + res) % res) * res + ((gx + res) % res);

        const forceX = ff.fx[gi] || 0;
        const forceY = ff.fy[gi] || 0;

        p.vx += forceX * forceScale;
        p.vy += forceY * forceScale;

        p.vx += (Math.random() - 0.5) * vibration;
        p.vy += (Math.random() - 0.5) * vibration;

        p.vx *= damping;
        p.vy *= damping;

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x += 1;
        if (p.x >= 1) p.x -= 1;
        if (p.y < 0) p.y += 1;
        if (p.y >= 1) p.y -= 1;
      }

      // Fade trail — slightly faster when recognized for more responsive morphing
      const fadeAlpha = isRecognized ? 0.08 : 0.12;
      ctx.fillStyle = isRecognized
        ? `rgba(5, 8, 18, ${fadeAlpha})`
        : `rgba(8, 6, 20, ${fadeAlpha})`;
      ctx.fillRect(0, 0, size, size);

      // Draw particles
      if (isRecognized) {
        // Recognized: warm gold/teal palette that shifts with time
        const hueShift = Math.sin(timeRef.current * 0.05) * 15;
        for (const p of pp) {
          const px = Math.floor(p.x * size);
          const py = Math.floor(p.y * size);
          const b = p.b;
          // Gold core with teal edges — colors shift subtly
          const baseHue = 38 + hueShift + (p.b - 0.5) * 30;
          const sat = 70 + b * 20;
          const light = 45 + b * 25;
          ctx.fillStyle = `hsla(${baseHue}, ${sat}%, ${light}%, ${0.55 + b * 0.35})`;
          ctx.fillRect(px, py, p.s, p.s);
        }
      } else {
        // Default: warm sand
        for (const p of pp) {
          const px = Math.floor(p.x * size);
          const py = Math.floor(p.y * size);
          const b = p.b;
          const r = Math.floor(180 * b + 60);
          const g = Math.floor(140 * b + 40);
          const bl = Math.floor(40 * b + 15);
          ctx.fillStyle = `rgba(${r},${g},${bl},${0.5 + b * 0.4})`;
          ctx.fillRect(px, py, p.s, p.s);
        }
      }

      frameRef.current = requestAnimationFrame(loop);
    };

    frameRef.current = requestAnimationFrame(loop);
    return () => {
      running = false;
      cancelAnimationFrame(frameRef.current);
    };
  }, [size, isRecognized]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-lg border border-border border-glow"
    />
  );
}

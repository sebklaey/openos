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
}

function chladni(modes: EDNAMode[], x: number, y: number): number {
  let s = 0;
  for (const { n, m, a, p } of modes) {
    s += (Math.cos(n * x + p) * Math.cos(m * y) - Math.cos(m * x) * Math.cos(n * y + p)) * a;
  }
  return s;
}

function buildForceField(modes: EDNAMode[], res: number) {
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
      // Gradient of f² = 2f * df/dx, negated → force toward nodes
      fx[idx] = -(v * (vxp - vxm));
      fy[idx] = -(v * (vyp - vym));
    }
  }
  return { fx, fy, res };
}

export default function ChladniVisualizer({ modes, field, confidence, size = 280 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef<number>(0);
  const forceFieldRef = useRef<{ fx: Float32Array; fy: Float32Array; res: number } | null>(null);

  // Init particles once
  useEffect(() => {
    const p: Particle[] = [];
    for (let i = 0; i < 1500; i++) {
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
  }, []);

  // Rebuild force field when modes change
  useEffect(() => {
    if (modes.length > 0) {
      forceFieldRef.current = buildForceField(modes, 64);
    }
  }, [modes]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "hsl(250, 40%, 5%)";
    ctx.fillRect(0, 0, size, size);

    let running = true;

    const loop = () => {
      if (!running) return;

      const pp = particlesRef.current;
      const ff = forceFieldRef.current;

      if (!pp.length || !ff) {
        frameRef.current = requestAnimationFrame(loop);
        return;
      }

      const res = ff.res;

      // Move particles using precomputed force field
      for (const p of pp) {
        const gx = Math.floor(p.x * res) % res;
        const gy = Math.floor(p.y * res) % res;
        const gi = ((gy + res) % res) * res + ((gx + res) % res);

        const forceX = ff.fx[gi] || 0;
        const forceY = ff.fy[gi] || 0;

        // Apply force toward nodes
        p.vx += forceX * 0.00015;
        p.vy += forceY * 0.00015;

        // Tiny vibration keeps it alive
        p.vx += (Math.random() - 0.5) * 0.0002;
        p.vy += (Math.random() - 0.5) * 0.0002;

        // Strong damping — sand settles
        p.vx *= 0.88;
        p.vy *= 0.88;

        p.x += p.vx;
        p.y += p.vy;

        // Wrap
        if (p.x < 0) p.x += 1;
        if (p.x >= 1) p.x -= 1;
        if (p.y < 0) p.y += 1;
        if (p.y >= 1) p.y -= 1;
      }

      // Fade trail
      ctx.fillStyle = "rgba(8, 6, 20, 0.12)";
      ctx.fillRect(0, 0, size, size);

      // Draw particles as sand grains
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

      frameRef.current = requestAnimationFrame(loop);
    };

    loop();
    return () => {
      running = false;
      cancelAnimationFrame(frameRef.current);
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-lg border border-border border-glow"
    />
  );
}

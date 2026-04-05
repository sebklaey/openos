import { useRef, useEffect } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Props {
  modes: EDNAMode[];
  field: EDNAForceField | null;
  confidence: number;
  size?: number;
}

function chladni(modes: EDNAMode[], x: number, y: number): number {
  let s = 0;
  for (let i = 0; i < modes.length; i++) {
    const m = modes[i];
    s += (Math.cos(m.n * x + m.p) * Math.cos(m.m * y) -
          Math.cos(m.m * x) * Math.cos(m.n * y + m.p)) * m.a;
  }
  return s;
}

export default function ChladniVisualizer({ modes, field, confidence, size = 280 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef<number>(0);
  const timeRef = useRef(0);

  useEffect(() => {
    const count = 1200;
    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * size,
        y: Math.random() * size,
        vx: 0,
        vy: 0,
        life: 0.3 + Math.random() * 0.7,
      });
    }
    particlesRef.current = particles;
  }, [size]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let running = true;

    const draw = () => {
      if (!running) return;
      timeRef.current += 0.008;
      const t = timeRef.current;

      ctx.fillStyle = "rgba(8, 12, 16, 0.15)";
      ctx.fillRect(0, 0, size, size);

      const particles = particlesRef.current;
      const scale = Math.PI * 2 / size;
      const strength = 0.4 + confidence * 0.6;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const px = p.x * scale;
        const py = p.y * scale;

        // Chladni force from modes
        const v = chladni(modes, px + t * 0.3, py + t * 0.2);
        const dx = chladni(modes, px + 0.05, py) - chladni(modes, px - 0.05, py);
        const dy = chladni(modes, px, py + 0.05) - chladni(modes, px, py - 0.05);

        // Particles move toward nodal lines (where v ≈ 0)
        const force = -v * strength * 1.2;
        p.vx += force * dx * 0.8;
        p.vy += force * dy * 0.8;

        // Damping
        p.vx *= 0.92;
        p.vy *= 0.92;

        // Slight vibration
        p.vx += (Math.random() - 0.5) * 0.3 * (1 - confidence * 0.5);
        p.vy += (Math.random() - 0.5) * 0.3 * (1 - confidence * 0.5);

        p.x += p.vx;
        p.y += p.vy;

        // Wrap
        if (p.x < 0) p.x += size;
        if (p.x >= size) p.x -= size;
        if (p.y < 0) p.y += size;
        if (p.y >= size) p.y -= size;

        // Draw
        const brightness = 0.3 + Math.abs(v) * 0.7;
        const alpha = p.life * brightness * (0.5 + confidence * 0.5);
        const hue = 160 + v * 30;
        ctx.fillStyle = `hsla(${hue}, 80%, ${50 + confidence * 20}%, ${alpha})`;
        ctx.fillRect(p.x, p.y, 1.5, 1.5);
      }

      frameRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => { running = false; cancelAnimationFrame(frameRef.current); };
  }, [modes, confidence, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-lg border border-border border-glow"
    />
  );
}

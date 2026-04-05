import { useRef, useEffect } from "react";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  settled: number; // how settled the grain is (0=moving, 1=still)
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
  const plateRef = useRef<ImageData | null>(null);

  useEffect(() => {
    const count = 2400;
    const particles: Particle[] = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * size,
        y: Math.random() * size,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        size: 1.2 + Math.random() * 1.4,
        settled: 0,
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
      timeRef.current += 0.005;
      const t = timeRef.current;

      // Dark plate background with subtle metallic sheen
      ctx.fillStyle = "hsl(220, 15%, 6%)";
      ctx.fillRect(0, 0, size, size);

      // Subtle plate texture - concentric rings like brushed aluminum
      ctx.strokeStyle = "hsla(160, 20%, 20%, 0.04)";
      ctx.lineWidth = 0.5;
      for (let r = 20; r < size; r += 30) {
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      const particles = particlesRef.current;
      const scale = Math.PI * 2 / size;
      const strength = 0.5 + confidence * 0.8;
      const vibration = 0.8 + Math.sin(t * 3) * 0.3; // plate vibration pulse

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const px = p.x * scale;
        const py = p.y * scale;

        // Chladni value at this point - where v≈0 are nodal lines
        const v = chladni(modes, px + t * 0.2, py + t * 0.15);
        
        // Gradient toward nodal lines
        const dx = chladni(modes, px + 0.04, py) - chladni(modes, px - 0.04, py);
        const dy = chladni(modes, px, py + 0.04) - chladni(modes, px, py - 0.04);

        // Force pushes grains toward nodal lines (v=0)
        const absV = Math.abs(v);
        const force = -v * strength * 1.5;
        
        p.vx += force * dx * 0.6;
        p.vy += force * dy * 0.6;

        // Plate vibration - shakes grains loose periodically
        p.vx += (Math.random() - 0.5) * vibration * 0.4 * (1 - confidence * 0.3);
        p.vy += (Math.random() - 0.5) * vibration * 0.4 * (1 - confidence * 0.3);

        // Grains near nodal lines settle more (more friction)
        const nearNodeLine = absV < 0.15;
        const friction = nearNodeLine ? 0.85 : 0.93;
        p.vx *= friction;
        p.vy *= friction;

        // Track how settled the grain is
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        p.settled = p.settled * 0.95 + (speed < 0.3 && nearNodeLine ? 0.05 : 0);

        p.x += p.vx;
        p.y += p.vy;

        // Bounce off edges (plate boundary)
        const margin = 4;
        if (p.x < margin) { p.x = margin; p.vx *= -0.5; }
        if (p.x >= size - margin) { p.x = size - margin; p.vx *= -0.5; }
        if (p.y < margin) { p.y = margin; p.vy *= -0.5; }
        if (p.y >= size - margin) { p.y = size - margin; p.vy *= -0.5; }

        // Draw sand grain
        const settledAlpha = 0.5 + p.settled * 0.5;
        const movingGlow = Math.min(speed * 0.15, 0.4);
        
        // Settled grains: warm sand color. Moving grains: slight green glow
        if (p.settled > 0.3) {
          // Accumulated sand grain - warm beige/gold
          const hue = 38 + Math.sin(p.x * 0.1) * 8;
          const lightness = 55 + p.settled * 20;
          ctx.fillStyle = `hsla(${hue}, 50%, ${lightness}%, ${settledAlpha * 0.9})`;
        } else {
          // Moving grain - slight cyan/green tint from plate vibration
          const hue = 160 + absV * 40;
          const alpha = 0.4 + movingGlow;
          ctx.fillStyle = `hsla(${hue}, 60%, 60%, ${alpha})`;
        }

        // Draw as irregular grain shape
        const s = p.size * (0.8 + p.settled * 0.3);
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, s, s * (0.7 + Math.random() * 0.3), 
                    p.x * 0.5 + p.y * 0.3, 0, Math.PI * 2);
        ctx.fill();

        // Tiny highlight on top of settled grains
        if (p.settled > 0.5) {
          ctx.fillStyle = `hsla(45, 80%, 85%, ${p.settled * 0.3})`;
          ctx.fillRect(p.x - 0.3, p.y - 0.5, 0.6, 0.6);
        }
      }

      // Soft vignette around plate edges
      const grad = ctx.createRadialGradient(size/2, size/2, size * 0.35, size/2, size/2, size * 0.52);
      grad.addColorStop(0, "transparent");
      grad.addColorStop(1, "hsla(220, 15%, 6%, 0.6)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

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

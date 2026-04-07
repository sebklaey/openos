/**
 * HeartBloom — Animated particle field that pulses with identity state.
 * Deep Space / Neon Bio-Organic aesthetic.
 */
import { useRef, useEffect } from "react";

interface Props {
  isRecognized: boolean;
  isInteracting: boolean;
  identityHash: string;
  size?: number;
}

interface BloomParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  hue: number;
}

export default function HeartBloom({ isRecognized, isInteracting, identityHash, size = 300 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<BloomParticle[]>([]);
  const frameRef = useRef(0);
  const pulseRef = useRef(0);

  // Seed from identity hash for consistent visual
  const seed = useRef(0);
  useEffect(() => {
    let s = 0;
    for (let i = 2; i < Math.min(identityHash.length, 18); i++) {
      s = (s * 31 + identityHash.charCodeAt(i)) | 0;
    }
    seed.current = Math.abs(s);
  }, [identityHash]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    let running = true;

    // Initialize particles in bloom pattern
    const pp = particlesRef.current;
    if (pp.length === 0) {
      for (let i = 0; i < 200; i++) {
        const angle = Math.random() * Math.PI * 2;
        const dist = Math.random() * size * 0.35;
        pp.push({
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          vx: 0,
          vy: 0,
          r: 0.5 + Math.random() * 2,
          life: Math.random() * 200,
          maxLife: 150 + Math.random() * 100,
          hue: Math.random() > 0.5 ? 345 : 175, // Pink or Cyan
        });
      }
    }

    const loop = () => {
      if (!running) return;

      pulseRef.current += isInteracting ? 0.04 : 0.015;
      const pulse = Math.sin(pulseRef.current) * 0.5 + 0.5;
      const bloomIntensity = isRecognized ? 1 : 0.3;

      // Clear with fade
      ctx.fillStyle = "rgba(11, 13, 17, 0.15)";
      ctx.fillRect(0, 0, size, size);

      // Center glow
      if (isRecognized) {
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.4);
        grad.addColorStop(0, `hsla(345, 80%, 50%, ${0.08 * pulse * bloomIntensity})`);
        grad.addColorStop(0.5, `hsla(175, 80%, 50%, ${0.03 * pulse})`);
        grad.addColorStop(1, "transparent");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }

      // Update & draw particles
      for (const p of pp) {
        p.life++;
        if (p.life > p.maxLife) {
          // Reset particle
          const angle = Math.random() * Math.PI * 2;
          const dist = 10 + Math.random() * 30;
          p.x = cx + Math.cos(angle) * dist;
          p.y = cy + Math.sin(angle) * dist;
          p.life = 0;
          p.hue = Math.random() > 0.5 ? 345 : 175;
        }

        // Bloom pattern: particles spiral outward
        const dx = p.x - cx;
        const dy = p.y - cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx);

        // Spiral force with bloom petals
        const petalCount = 5 + (seed.current % 4);
        const petalForce = Math.cos(angle * petalCount + pulseRef.current * 0.5);
        const radialSpeed = (0.15 + petalForce * 0.1) * bloomIntensity;
        const tangentialSpeed = 0.3 * bloomIntensity;

        p.vx += (Math.cos(angle) * radialSpeed - Math.sin(angle) * tangentialSpeed) * 0.1;
        p.vy += (Math.sin(angle) * radialSpeed + Math.cos(angle) * tangentialSpeed) * 0.1;

        // Pulse breathing
        if (isInteracting) {
          const breathForce = Math.sin(pulseRef.current * 2) * 0.05;
          p.vx += dx / dist * breathForce;
          p.vy += dy / dist * breathForce;
        }

        p.vx *= 0.96;
        p.vy *= 0.96;
        p.x += p.vx;
        p.y += p.vy;

        // Draw
        const lifeRatio = p.life / p.maxLife;
        const alpha = Math.sin(lifeRatio * Math.PI) * 0.8;
        const sat = isRecognized ? "80%" : "40%";
        const light = isRecognized ? "60%" : "35%";

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + pulse * 0.3), 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue}, ${sat}, ${light}, ${alpha})`;
        ctx.fill();

        // Glow trail for recognized state
        if (isRecognized && alpha > 0.3) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
          ctx.fillStyle = `hsla(${p.hue}, 80%, 50%, ${alpha * 0.1})`;
          ctx.fill();
        }
      }

      frameRef.current = requestAnimationFrame(loop);
    };

    loop();
    return () => {
      running = false;
      cancelAnimationFrame(frameRef.current);
    };
  }, [size, isRecognized, isInteracting, identityHash]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="rounded-xl"
    />
  );
}

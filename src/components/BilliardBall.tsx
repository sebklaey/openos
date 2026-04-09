/**
 * BilliardBall — A ball that bounces around the screen like on a billiard table.
 * User can flick/swipe it to generate behavioral data.
 */
import { useRef, useEffect, useCallback } from "react";

interface Props {
  active: boolean;
}

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export default function BilliardBall({ active }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballRef = useRef<Ball>({ x: 0, y: 0, vx: 3, vy: 2, r: 22 });
  const frameRef = useRef(0);
  const dragRef = useRef<{ startX: number; startY: number; startT: number; isDragging: boolean }>({
    startX: 0, startY: 0, startT: 0, isDragging: false,
  });
  const trailRef = useRef<{ x: number; y: number; age: number }[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);

  const resize = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const rect = container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = `${rect.width}px`;
    canvas.style.height = `${rect.height}px`;

    const b = ballRef.current;
    if (b.x === 0) {
      b.x = rect.width / 2;
      b.y = rect.height / 2;
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    resize();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [active, resize]);

  // Touch / mouse handlers
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const getPos = (e: MouseEvent | TouchEvent) => {
      const t = "touches" in e && e.touches[0];
      return { x: t ? t.clientX : (e as MouseEvent).clientX, y: t ? t.clientY : (e as MouseEvent).clientY };
    };

    const onDown = (e: MouseEvent | TouchEvent) => {
      const pos = getPos(e);
      const b = ballRef.current;
      const dx = pos.x - b.x, dy = pos.y - b.y;
      if (Math.sqrt(dx * dx + dy * dy) < b.r * 3) {
        dragRef.current = { startX: pos.x, startY: pos.y, startT: Date.now(), isDragging: true };
        b.vx = 0; b.vy = 0;
      }
    };

    const onUp = (e: MouseEvent | TouchEvent) => {
      if (!dragRef.current.isDragging) return;
      const pos = getPos(e);
      const dt = Math.max(1, Date.now() - dragRef.current.startT);
      const dx = pos.x - dragRef.current.startX;
      const dy = pos.y - dragRef.current.startY;
      const speed = Math.min(25, Math.sqrt(dx * dx + dy * dy) / dt * 15);
      const angle = Math.atan2(dy, dx);
      ballRef.current.vx = Math.cos(angle) * speed;
      ballRef.current.vy = Math.sin(angle) * speed;
      dragRef.current.isDragging = false;
    };

    canvas.addEventListener("mousedown", onDown);
    canvas.addEventListener("touchstart", onDown, { passive: true });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);

    return () => {
      canvas.removeEventListener("mousedown", onDown);
      canvas.removeEventListener("touchstart", onDown);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
    };
  }, [active]);

  // Animation loop
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    let running = true;

    const loop = () => {
      if (!running) return;
      const container = containerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;
      const b = ballRef.current;

      // Physics
      if (!dragRef.current.isDragging) {
        b.x += b.vx;
        b.y += b.vy;
        b.vx *= 0.997; // slight friction
        b.vy *= 0.997;

        // Bounce off walls
        if (b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * 0.95; }
        if (b.x + b.r > w) { b.x = w - b.r; b.vx = -Math.abs(b.vx) * 0.95; }
        if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * 0.95; }
        if (b.y + b.r > h) { b.y = h - b.r; b.vy = -Math.abs(b.vy) * 0.95; }
      }

      // Trail
      const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (speed > 0.5) {
        trailRef.current.push({ x: b.x, y: b.y, age: 0 });
        if (trailRef.current.length > 40) trailRef.current.shift();
      }

      // Clear
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Draw cushion borders (billiard table feel)
      ctx.strokeStyle = "hsla(345, 80%, 50%, 0.08)";
      ctx.lineWidth = 3;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      // Corner pockets (decorative)
      for (const [px, py] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) {
        ctx.beginPath();
        ctx.arc(px, py, 6, 0, Math.PI * 2);
        ctx.fillStyle = "hsla(345, 80%, 50%, 0.15)";
        ctx.fill();
      }

      // Draw trail
      for (let i = 0; i < trailRef.current.length; i++) {
        const t = trailRef.current[i];
        t.age++;
        const alpha = Math.max(0, 1 - t.age / 30) * 0.4;
        ctx.beginPath();
        ctx.arc(t.x, t.y, b.r * (0.3 + i / trailRef.current.length * 0.5), 0, Math.PI * 2);
        ctx.fillStyle = `hsla(345, 80%, 60%, ${alpha})`;
        ctx.fill();
      }
      trailRef.current = trailRef.current.filter(t => t.age < 30);

      // Draw ball
      const grad = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
      grad.addColorStop(0, "hsla(345, 90%, 75%, 0.95)");
      grad.addColorStop(0.6, "hsla(345, 80%, 55%, 0.9)");
      grad.addColorStop(1, "hsla(345, 70%, 35%, 0.85)");
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      // Ball glow
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r * 2, 0, Math.PI * 2);
      const glow = ctx.createRadialGradient(b.x, b.y, b.r, b.x, b.y, b.r * 2);
      glow.addColorStop(0, `hsla(345, 80%, 55%, ${Math.min(0.3, speed * 0.02)})`);
      glow.addColorStop(1, "transparent");
      ctx.fillStyle = glow;
      ctx.fill();

      // Specular highlight
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.25, b.y - b.r * 0.25, b.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "hsla(0, 0%, 100%, 0.25)";
      ctx.fill();

      ctx.restore();
      frameRef.current = requestAnimationFrame(loop);
    };

    loop();
    return () => { running = false; cancelAnimationFrame(frameRef.current); };
  }, [active]);

  if (!active) return null;

  return (
    <div ref={containerRef} className="relative w-full rounded-xl overflow-hidden" style={{ height: "300px" }}>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 z-30 pointer-events-auto"
        style={{ touchAction: "pan-y" }}
      />
    </div>
  );
}

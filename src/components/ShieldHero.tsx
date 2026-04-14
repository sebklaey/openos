import { useEffect, useRef, useState } from "react";
import web4Logo from "@/assets/web4-logo.png";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  life: number;
  maxLife: number;
  angle: number;
  radius: number;
  speed: number;
}

interface ShieldHeroProps {
  isHumanRecognized?: boolean;
  identityId?: string; // e.g. "0xABCD1234" — last 3 digits shown
}

export default function ShieldHero({ isHumanRecognized, identityId }: ShieldHeroProps = {}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [shimmerAngle, setShimmerAngle] = useState(0);

  // Sand dust particle system
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let particles: Particle[] = [];
    const PARTICLE_COUNT = 120;

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (rect) {
        canvas.width = rect.width * 2;
        canvas.height = rect.height * 2;
        canvas.style.width = rect.width + "px";
        canvas.style.height = rect.height + "px";
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const cx = () => canvas.width / 2;
    const cy = () => canvas.height / 2;

    // Initialize particles in orbital positions
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = 180 + Math.random() * 280;
      particles.push({
        x: cx() + Math.cos(angle) * radius,
        y: cy() + Math.sin(angle) * radius,
        vx: 0, vy: 0,
        size: 1 + Math.random() * 3,
        opacity: 0.1 + Math.random() * 0.5,
        life: Math.random() * 200,
        maxLife: 200 + Math.random() * 200,
        angle,
        radius,
        speed: 0.003 + Math.random() * 0.008,
      });
    }

    let t = 0;
    const draw = () => {
      t++;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const centerX = cx();
      const centerY = cy();

      // Draw sand dust particles
      for (const p of particles) {
        p.angle += p.speed;
        p.life++;

        // Slight radius oscillation
        const rOsc = p.radius + Math.sin(t * 0.01 + p.angle * 3) * 30;
        p.x = centerX + Math.cos(p.angle) * rOsc;
        p.y = centerY + Math.sin(p.angle) * rOsc * 0.7; // Elliptical orbit

        // Reset particle
        if (p.life > p.maxLife) {
          p.life = 0;
          p.angle = Math.random() * Math.PI * 2;
          p.radius = 180 + Math.random() * 280;
          p.speed = 0.003 + Math.random() * 0.008;
        }

        // Fade in/out
        const lifeRatio = p.life / p.maxLife;
        const fadeOpacity = lifeRatio < 0.1
          ? lifeRatio / 0.1
          : lifeRatio > 0.8
            ? (1 - lifeRatio) / 0.2
            : 1;

        const alpha = p.opacity * fadeOpacity;

        // Sand color palette — warm gold to amber
        const hue = 35 + Math.sin(p.angle) * 15;
        const sat = 60 + Math.sin(t * 0.005 + p.angle) * 20;
        ctx.fillStyle = `hsla(${hue}, ${sat}%, 65%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();

        // Tiny glow trail
        if (p.size > 2) {
          ctx.fillStyle = `hsla(${hue}, ${sat}%, 75%, ${alpha * 0.3})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Inner glow ring around shield area
      const gradient = ctx.createRadialGradient(centerX, centerY, 100, centerX, centerY, 250);
      gradient.addColorStop(0, "hsla(40, 70%, 55%, 0.03)");
      gradient.addColorStop(0.5, "hsla(175, 60%, 50%, 0.02)");
      gradient.addColorStop(1, "transparent");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      animId = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Shimmer rotation
  useEffect(() => {
    let frame: number;
    const tick = () => {
      setShimmerAngle(a => (a + 0.5) % 360);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={containerRef} className="relative w-full flex items-center justify-center" style={{ height: "min(70vh, 600px)" }}>
      {/* Particle canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 pointer-events-none"
        style={{ opacity: 0.9 }}
      />

      {/* 3D Shield container */}
      <div className="relative z-10 flex flex-col items-center gap-6">
        {/* Shield with 3D transforms and glow */}
        <div
          className="relative"
          style={{
            perspective: "800px",
          }}
        >
          {/* Outer glow ring */}
          <div
            className="absolute -inset-8 rounded-full"
            style={{
              background: `conic-gradient(from ${shimmerAngle}deg, transparent, hsla(40, 80%, 55%, 0.25), transparent, hsla(175, 70%, 50%, 0.2), transparent)`,
              filter: "blur(20px)",
              animation: "pulse 4s ease-in-out infinite",
            }}
          />

          {/* Shield base with 3D effect */}
          <div
            className="relative"
            style={{
              width: "180px",
              height: "180px",
              transform: "rotateX(8deg) rotateY(-5deg)",
              transformStyle: "preserve-3d",
            }}
          >
            {/* Shadow / depth layer */}
            <div
              className="absolute inset-0 rounded-3xl"
              style={{
                background: "linear-gradient(145deg, hsla(40, 60%, 45%, 0.4), hsla(175, 50%, 35%, 0.3))",
                transform: "translateZ(-10px)",
                filter: "blur(12px)",
              }}
            />

            {/* Main shield face */}
            <div
              className="absolute inset-0 rounded-3xl overflow-hidden"
              style={{
                background: "linear-gradient(145deg, hsl(var(--background)), hsl(var(--secondary)))",
                border: "1px solid hsla(40, 60%, 55%, 0.3)",
                boxShadow: `
                  0 0 60px hsla(40, 70%, 50%, 0.15),
                  0 0 120px hsla(175, 60%, 45%, 0.08),
                  inset 0 1px 0 hsla(40, 80%, 70%, 0.2),
                  inset 0 -1px 0 hsla(175, 60%, 40%, 0.1)
                `,
                transform: "translateZ(0px)",
              }}
            >
              {/* Shimmer sweep overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(${shimmerAngle}deg, transparent 30%, hsla(40, 80%, 70%, 0.12) 50%, transparent 70%)`,
                }}
              />

              {/* Logo */}
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <img
                  src={web4Logo}
                  alt="Web4 Shield"
                  width={140}
                  height={140}
                  className="w-full h-full object-contain drop-shadow-lg"
                  style={{
                    filter: "drop-shadow(0 0 20px hsla(40, 70%, 55%, 0.3)) drop-shadow(0 0 40px hsla(175, 60%, 45%, 0.15))",
                  }}
                />
              </div>

              {/* Glass highlight */}
              <div
                className="absolute inset-0 rounded-3xl"
                style={{
                  background: "linear-gradient(160deg, hsla(0, 0%, 100%, 0.08) 0%, transparent 50%)",
                }}
              />
            </div>

            {/* Edge highlight */}
            <div
              className="absolute -inset-[1px] rounded-3xl pointer-events-none"
              style={{
                background: `conic-gradient(from ${shimmerAngle + 180}deg, transparent 60%, hsla(40, 80%, 65%, 0.3) 75%, transparent 90%)`,
                mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
                maskComposite: "exclude",
                WebkitMaskComposite: "xor",
                padding: "1px",
                borderRadius: "1.5rem",
              }}
            />
          </div>
        </div>

        {/* Title underneath */}
        <div className="text-center space-y-2 relative z-10">
          <h2
            className="font-orbitron text-2xl lg:text-3xl font-black tracking-widest"
            style={{
              background: "linear-gradient(135deg, hsl(var(--foreground)), hsla(40, 60%, 65%, 1), hsl(var(--foreground)))",
              backgroundSize: "200% 100%",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              animation: "shimmer-text 4s ease-in-out infinite",
            }}
          >
            OPEN<span style={{ WebkitTextFillColor: "transparent", background: "linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))", WebkitBackgroundClip: "text" }}>OS</span>
          </h2>
          <p className="font-mono text-[10px] tracking-[6px] uppercase text-muted-foreground">
            Web4 Identity Protocol
          </p>
          
          {/* Human recognized badge */}
          {isHumanRecognized && (
            <div className="flex items-center justify-center gap-2 mt-3 animate-in fade-in slide-in-from-bottom-2 duration-700">
              <div
                className="flex items-center gap-2 px-4 py-1.5 rounded-full font-mono text-[11px] font-bold tracking-wider"
                style={{
                  background: "linear-gradient(135deg, hsla(175, 70%, 45%, 0.15), hsla(40, 70%, 50%, 0.1))",
                  border: "1px solid hsla(175, 60%, 50%, 0.3)",
                  boxShadow: "0 0 20px hsla(175, 60%, 45%, 0.15), inset 0 1px 0 hsla(175, 80%, 70%, 0.1)",
                  color: "hsl(var(--bloom-cyan))",
                }}
              >
                <span className="h-2 w-2 rounded-full bg-accent animate-pulse" />
                HUMAN
                {identityId && (
                  <span style={{ color: "hsla(40, 70%, 65%, 0.9)" }}>
                    ·{identityId.slice(-3)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes shimmer-text {
          0%, 100% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
        }
      `}</style>
    </div>
  );
}

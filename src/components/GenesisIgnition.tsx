/**
 * GenesisIgnition — Animated ignition sequence overlay.
 * Shows during Initial Genesis auto-ignition with progress stages.
 */
import { useState, useEffect, useRef } from "react";
import type { ChainPhase } from "@/hooks/useBlockchainIdentity";

interface Props {
  phase: ChainPhase;
  displayId: string;
  identityHash: string;
}

const STAGES = [
  { label: "Hardware DNA", icon: "🧬", duration: 800 },
  { label: "Human Noise", icon: "🌊", duration: 1200 },
  { label: "Genesis Hash", icon: "⚡", duration: 600 },
  { label: "Chain Anchor", icon: "⛓️", duration: 1000 },
  { label: "CNSA 2.0 Unlock", icon: "🔓", duration: 500 },
];

export default function GenesisIgnition({ phase, displayId, identityHash }: Props) {
  const [activeStage, setActiveStage] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);
  const [visible, setVisible] = useState(false);
  const [fadeOut, setFadeOut] = useState(false);
  const wasIgniting = useRef(false);

  const isIgniting = phase === "genesis-pending" || phase === "genesis-verified" || phase === "anchoring";
  const justRecognized = phase === "recognized" && wasIgniting.current;

  // Show overlay when ignition starts
  useEffect(() => {
    if (isIgniting && !visible) {
      setVisible(true);
      setActiveStage(0);
      setShowSuccess(false);
      setFadeOut(false);
      wasIgniting.current = true;
    }
  }, [isIgniting]);

  // Advance stages based on phase
  useEffect(() => {
    if (!visible) return;
    if (phase === "genesis-pending") setActiveStage(1);
    if (phase === "genesis-verified") setActiveStage(2);
    if (phase === "anchoring") setActiveStage(3);
  }, [phase, visible]);

  // Success + auto-dismiss
  useEffect(() => {
    if (justRecognized && visible && !showSuccess) {
      setActiveStage(4);
      const t1 = setTimeout(() => setShowSuccess(true), 500);
      const t2 = setTimeout(() => setFadeOut(true), 2800);
      const t3 = setTimeout(() => {
        setVisible(false);
        wasIgniting.current = false;
      }, 3400);
      return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    }
  }, [justRecognized, visible, showSuccess]);

  // Hide if phase goes to error/unrecognized
  useEffect(() => {
    if ((phase === "error" || phase === "unrecognized") && visible) {
      setFadeOut(true);
      const t = setTimeout(() => { setVisible(false); wasIgniting.current = false; }, 600);
      return () => clearTimeout(t);
    }
  }, [phase, visible]);

  if (!visible) return null;

  const progress = ((activeStage + 1) / STAGES.length) * 100;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex items-center justify-center transition-opacity duration-500 ${fadeOut ? "opacity-0" : "opacity-100"}`}
      style={{ background: "radial-gradient(circle at center, hsl(var(--bloom-pink) / 0.08) 0%, hsl(var(--background)) 70%)" }}
    >
      {/* Pulsing ring background */}
      <div className="absolute w-80 h-80 rounded-full animate-pulse" style={{
        border: "1px solid hsl(var(--bloom-pink) / 0.15)",
        boxShadow: "0 0 80px hsl(var(--bloom-pink) / 0.08), inset 0 0 60px hsl(var(--bloom-cyan) / 0.05)",
      }} />
      <div className="absolute w-96 h-96 rounded-full animate-pulse" style={{
        animationDelay: "0.5s",
        border: "1px solid hsl(var(--bloom-cyan) / 0.08)",
      }} />

      <div className="relative flex flex-col items-center gap-6 max-w-xs px-4">
        {/* Central ignition icon */}
        <div className={`text-5xl transition-all duration-700 ${showSuccess ? "scale-125" : "scale-100"}`} style={{
          filter: `drop-shadow(0 0 20px ${showSuccess ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))"})`,
        }}>
          {showSuccess ? "✦" : isIgniting ? "◉" : "◎"}
        </div>

        {/* Title */}
        <div className="text-center">
          <h2 className="font-mono text-xs tracking-[4px] uppercase" style={{
            color: showSuccess ? "hsl(var(--bloom-cyan))" : "hsl(var(--bloom-pink))",
          }}>
            {showSuccess ? "Genesis Complete" : "Initial Genesis"}
          </h2>
          {showSuccess && displayId && (
            <p className="font-mono text-[10px] text-muted-foreground mt-1">
              {displayId}
            </p>
          )}
        </div>

        {/* Progress bar */}
        <div className="w-full">
          <div className="h-[2px] w-full rounded-full overflow-hidden" style={{ background: "hsl(var(--bloom-pink) / 0.15)" }}>
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${progress}%`,
                background: showSuccess
                  ? "hsl(var(--bloom-cyan))"
                  : "linear-gradient(90deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))",
                boxShadow: "0 0 8px hsl(var(--bloom-pink) / 0.5)",
              }}
            />
          </div>
        </div>

        {/* Stage indicators */}
        <div className="flex flex-col gap-2 w-full">
          {STAGES.map((stage, i) => {
            const done = i < activeStage || showSuccess;
            const active = i === activeStage && !showSuccess;
            return (
              <div
                key={stage.label}
                className={`flex items-center gap-3 font-mono text-[10px] transition-all duration-300 ${
                  done ? "opacity-100" : active ? "opacity-100" : "opacity-30"
                }`}
              >
                <span className={`text-sm ${active ? "animate-pulse" : ""}`}>{stage.icon}</span>
                <span style={{ color: done ? "hsl(var(--bloom-cyan))" : active ? "hsl(var(--bloom-pink))" : "hsl(var(--muted-foreground))" }}>
                  {stage.label}
                </span>
                <span className="ml-auto">
                  {done ? "✓" : active ? "..." : ""}
                </span>
              </div>
            );
          })}
        </div>

        {/* Hash preview */}
        {identityHash && identityHash.length > 10 && (
          <p className="font-mono text-[8px] text-muted-foreground truncate max-w-full text-center animate-fade-in">
            {identityHash.slice(0, 22)}…
          </p>
        )}
      </div>
    </div>
  );
}

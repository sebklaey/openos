/**
 * Onboarding — full-screen welcome flow explaining Heart Bloom Social features.
 * Shown once on first visit (persisted in localStorage).
 */
import { useState } from "react";

const ONBOARDING_KEY = "heartbloom-onboarded";

const STEPS = [
  {
    emoji: "💖",
    title: "Welcome to Heart Bloom",
    subtitle: "The Human-Only Social Network",
    description:
      "Heart Bloom is a decentralized social platform where your identity is proven by behavior — not passwords, not emails. Just you.",
    accent: "--bloom-pink",
  },
  {
    emoji: "🧬",
    title: "Behavioral Identity",
    subtitle: "Your Digital DNA",
    description:
      "As you interact, the app analyzes your unique behavioral patterns — how you type, move, and scroll — to build a one-of-a-kind identity hash. No two humans are the same.",
    accent: "--bloom-cyan",
  },
  {
    emoji: "⛏️",
    title: "Session Mining",
    subtitle: "Earn by Being Human",
    description:
      "Every second you spend interacting earns you HASH tokens. When ready, crystallize your session to mint tokens on-chain. 1 HASH = $1 USD.",
    accent: "--bloom-gold",
  },
  {
    emoji: "📱",
    title: "KLAEY Pay",
    subtitle: "Peer-to-Peer Payments",
    description:
      "Send HASH tokens to anyone via QR code — phone to phone, face to face. No banks, no intermediaries. Scan, confirm, done.",
    accent: "--bloom-pink",
  },
  {
    emoji: "🌐",
    title: "On-Chain Feed",
    subtitle: "Posts That Live Forever",
    description:
      "Every post is permanently stored on the Base blockchain. No servers, no censorship. Your words belong to you — forever verifiable, always on-chain.",
    accent: "--bloom-cyan",
  },
  {
    emoji: "🔌",
    title: "Embed Anywhere",
    subtitle: "Accept Payments on Your Website",
    description:
      "Add a 'Pay with KLAEY Pay' button to any website with just 2 lines of HTML. Let your visitors pay you directly in HASH tokens.",
    accent: "--bloom-gold",
  },
];

export function useOnboarding() {
  const [show, setShow] = useState(() => {
    return !localStorage.getItem(ONBOARDING_KEY);
  });

  const complete = () => {
    localStorage.setItem(ONBOARDING_KEY, "1");
    setShow(false);
  };

  return { showOnboarding: show, completeOnboarding: complete };
}

interface OnboardingProps {
  onComplete: () => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const next = () => {
    if (isLast) {
      onComplete();
    } else {
      setStep(s => s + 1);
    }
  };

  const skip = () => onComplete();

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95 backdrop-blur-md">
      <div className="w-full max-w-md mx-4 space-y-6">
        {/* Progress dots */}
        <div className="flex justify-center gap-2">
          {STEPS.map((_, i) => (
            <div
              key={i}
              className="h-1.5 rounded-full transition-all duration-500"
              style={{
                width: i === step ? 24 : 8,
                background:
                  i === step
                    ? `hsl(var(${current.accent}))`
                    : i < step
                    ? `hsl(var(${current.accent}) / 0.4)`
                    : "hsl(var(--muted))",
              }}
            />
          ))}
        </div>

        {/* Card */}
        <div
          className="rounded-3xl border p-8 text-center space-y-5 transition-all duration-500"
          style={{
            borderColor: `hsl(var(${current.accent}) / 0.2)`,
            background: `linear-gradient(135deg, hsl(var(${current.accent}) / 0.06), transparent)`,
          }}
        >
          {/* Icon */}
          <div
            className="text-6xl mx-auto animate-in zoom-in duration-500"
            key={step}
          >
            {current.emoji}
          </div>

          {/* Title */}
          <div>
            <h2
              className="font-display text-2xl font-extrabold tracking-wider mb-1"
              style={{ color: `hsl(var(${current.accent}))` }}
            >
              {current.title}
            </h2>
            <p
              className="font-mono text-[10px] tracking-[4px] uppercase"
              style={{ color: `hsl(var(${current.accent}) / 0.6)` }}
            >
              {current.subtitle}
            </p>
          </div>

          {/* Description */}
          <p className="font-mono text-xs leading-relaxed text-muted-foreground max-w-sm mx-auto">
            {current.description}
          </p>

          {/* Step indicator */}
          <div className="font-mono text-[9px] text-muted-foreground">
            {step + 1} / {STEPS.length}
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={skip}
            className="flex-1 py-3 rounded-xl font-mono text-xs font-semibold tracking-wider border transition-all hover:bg-muted/30"
            style={{ borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
          >
            SKIP
          </button>
          <button
            onClick={next}
            className="flex-1 py-3 rounded-xl font-mono text-xs font-bold tracking-wider transition-all active:scale-[0.97]"
            style={{
              background: `linear-gradient(135deg, hsl(var(--bloom-pink)), hsl(var(--bloom-cyan)))`,
              color: "hsl(var(--bloom-dark))",
              boxShadow: `0 4px 20px hsl(var(${current.accent}) / 0.3)`,
            }}
          >
            {isLast ? "GET STARTED ✦" : "NEXT →"}
          </button>
        </div>
      </div>
    </div>
  );
}

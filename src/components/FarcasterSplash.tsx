import { useState, useEffect } from "react";
import sdk from "@farcaster/frame-sdk";
import splashVideo from "../../public/splash-video.mp4.asset.json";

interface Props {
  onComplete: () => void;
}

export default function FarcasterSplash({ onComplete }: Props) {
  const [fadeOut, setFadeOut] = useState(false);

  useEffect(() => {
    // Signal Farcaster SDK that we're ready — this dismisses the native splash
    sdk.actions.ready().catch(() => {});

    const timer = setTimeout(() => setFadeOut(true), 3500);
    const end = setTimeout(onComplete, 4200);
    return () => { clearTimeout(timer); clearTimeout(end); };
  }, [onComplete]);

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center"
      style={{
        background: "#0b0d11",
        opacity: fadeOut ? 0 : 1,
        transition: "opacity 0.7s ease-out",
      }}
    >
      <video
        src={splashVideo.url}
        autoPlay
        muted
        playsInline
        loop
        className="w-48 h-48 object-contain rounded-2xl"
      />
      <p
        className="mt-6 font-orbitron text-lg font-bold tracking-widest"
        style={{ color: "hsl(var(--bloom-cyan))" }}
      >
        OpenOS
      </p>
      <p className="mt-1 font-mono text-[10px] text-muted-foreground tracking-[3px] uppercase">
        Loading…
      </p>
    </div>
  );
}

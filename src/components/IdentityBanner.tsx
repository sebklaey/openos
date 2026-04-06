import { type IdentityState } from "@/lib/identity";

interface Props {
  identityState: IdentityState;
  userName: string;
  matchScore: number;
  matchType: string;
  knownCount: number;
}

export default function IdentityBanner({ identityState, userName, matchScore, matchType, knownCount }: Props) {
  if (identityState === "scanning") return null;

  const isNew = identityState === "new";
  const accentColor = isNew ? "hsl(45, 90%, 55%)" : "hsl(142, 70%, 55%)";

  return (
    <div
      className="mb-4 rounded-2xl overflow-hidden animate-in slide-in-from-top-4 fade-in duration-700"
      style={{
        background: isNew
          ? "linear-gradient(135deg, hsla(45, 90%, 55%, 0.08), hsla(45, 90%, 55%, 0.02))"
          : "linear-gradient(135deg, hsla(142, 70%, 55%, 0.08), hsla(142, 70%, 55%, 0.02))",
        border: `1px solid ${isNew ? "hsla(45, 90%, 55%, 0.15)" : "hsla(142, 70%, 55%, 0.15)"}`,
      }}
    >
      <div className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <div
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: accentColor, boxShadow: `0 0 8px ${accentColor}44` }}
          />
          <span className="font-mono text-[9px] tracking-[4px] uppercase" style={{ color: isNew ? "hsl(30, 30%, 65%)" : "hsl(142, 70%, 55%)" }}>
            {isNew ? "IDENTITÄT KRISTALLISIERT" : "IDENTITÄT ERKANNT"}
          </span>
          {matchType === "cross-device" && (
            <span className="font-mono text-[8px] px-1.5 py-0.5 rounded border" style={{ borderColor: "hsla(210, 70%, 65%, 0.2)", background: "hsla(210, 70%, 65%, 0.12)", color: "hsl(210, 70%, 65%)" }}>
              CROSS-DEVICE
            </span>
          )}
        </div>

        {isNew ? (
          <>
            <p className="text-xs text-muted-foreground mb-2">Deine Verhaltens-DNA hat sich kristallisiert. Dein Name:</p>
            <div className="font-mono text-2xl font-extrabold tracking-wider mb-2.5" style={{ color: accentColor, textShadow: `0 0 40px ${accentColor}33` }}>
              {userName}
            </div>
            <p className="font-mono text-[11px] text-muted-foreground leading-relaxed">
              Dieser Name ist permanent aus deinem Verhaltensmuster abgeleitet.
              <br />Er kann nicht gefälscht werden. Er kann nicht kopiert werden. Er bist du.
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground mb-1.5">Hallo:</p>
            <div className="font-mono text-3xl font-extrabold tracking-wider mb-2" style={{ color: accentColor, textShadow: `0 0 40px ${accentColor}33` }}>
              {userName}
            </div>
            <p className="text-base font-semibold italic mb-1.5" style={{ color: accentColor }}>
              I know you.
            </p>
            <p className="font-mono text-[11px] text-muted-foreground">
              Behavioral Match: {Math.round(matchScore * 100)}% Ähnlichkeit
              {matchType === "cross-device" ? " — geräteübergreifend erkannt" : ""}
            </p>
          </>
        )}

        <div className="mt-3 pt-2.5 flex items-center justify-between font-mono text-[10px] text-muted-foreground" style={{ borderTop: `1px solid ${isNew ? "hsla(45, 90%, 55%, 0.08)" : "hsla(142, 70%, 55%, 0.08)"}` }}>
          <span>{knownCount} {knownCount === 1 ? "Identität" : "Identitäten"} im Vault</span>
          <span style={{ color: accentColor }}>
            {isNew ? "★ Erste Kristallisation" : "☆ Wiederkehrend"}
          </span>
        </div>
      </div>
    </div>
  );
}

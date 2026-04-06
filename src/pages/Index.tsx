import { useState } from "react";
import { useEdna } from "@/hooks/useEdna";
import ChladniVisualizer from "@/components/ChladniVisualizer";
import HumanProofBadge from "@/components/HumanProofBadge";
import SignalGrid from "@/components/SignalGrid";
import PostCard from "@/components/PostCard";
import CrystallizationStatus from "@/components/CrystallizationStatus";
import IdentityBanner from "@/components/IdentityBanner";
import { Shield, Fingerprint, Zap, Hash } from "lucide-react";
import { STABILITY_SNAPSHOTS } from "@/lib/identity";

const MOCK_POSTS = [
  { id: 1, author: "cypher_anon", handle: "@cyph3r", content: "Dezentrale Identität braucht keine Passwörter. Dein Verhalten IST dein Schlüssel. EDNA beweist es.", time: "2m", likes: 42, replies: 7, reposts: 12, humanScore: 0.95 },
  { id: 2, author: "zero_trace", handle: "@0xtrace", content: "Gerade mein Chladni-Muster erzeugt. Faszinierend wie einzigartig die Schwingungen sind — wie ein digitaler Fingerabdruck aus reinem Verhalten.", time: "8m", likes: 28, replies: 3, reposts: 5, humanScore: 0.87 },
  { id: 3, author: "node_runner", handle: "@noderun", content: "Bots werden immer besser. Aber sie können eines nicht: echtes menschliches Zögern, die kleinen Pausen zwischen den Gedanken. EDNA sieht das.", time: "15m", likes: 63, replies: 11, reposts: 19, humanScore: 0.92 },
  { id: 4, author: "data_ghost", handle: "@d4t4gh0st", content: "Privacy first. Keine Daten verlassen dein Gerät. Die Analyse passiert lokal. So muss es sein.", time: "23m", likes: 17, replies: 2, reposts: 4, humanScore: 0.78 },
  { id: 5, author: "signal_flux", handle: "@sigflux", content: "Wer glaubt CAPTCHAs wären die Zukunft hat noch nie Chladni-Resonanz gesehen. Mathematik > Bilderrätsel.", time: "31m", likes: 91, replies: 14, reposts: 31, humanScore: 0.88 },
  { id: 6, author: "suspect_entity", handle: "@s_ent1ty", content: "Buy followers now! Best prices! DM for details!!!", time: "45m", likes: 0, replies: 0, reposts: 0, humanScore: 0.12 },
];

const PHASE_COLORS = {
  collecting: "hsl(0, 70%, 55%)",
  forming: "hsl(45, 90%, 55%)",
  stabilizing: "hsl(210, 70%, 65%)",
  crystallized: "hsl(142, 70%, 55%)",
};

export default function Index() {
  const {
    proof, modes, field, getClassColor,
    phase, requirements, stableCount,
    identityState, userName, matchScore, matchType, knownCount,
  } = useEdna();
  const confidence = proof?.confidence ?? 0;
  const [tab, setTab] = useState<"feed" | "identity">("feed");
  const [compose, setCompose] = useState("");

  const phaseColor = PHASE_COLORS[phase];
  const isCrystallized = phase === "crystallized";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/92 backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl items-center justify-between px-4 py-3">
          <div>
            <div className="font-mono text-[8px] tracking-[5px] text-muted-foreground mb-0.5">EDNA-1 PROTOCOL</div>
            <div className="font-mono text-base font-bold tracking-wide" style={{ color: "hsl(45, 90%, 55%)" }}>Social Proof</div>
          </div>
          <div className="flex items-center gap-2">
            {isCrystallized && identityState !== "scanning" && (
              <div
                className="font-mono text-[10px] font-semibold px-2.5 py-1 rounded-xl border max-w-[130px] truncate"
                style={{
                  background: "hsla(142, 70%, 55%, 0.06)",
                  borderColor: "hsla(142, 70%, 55%, 0.15)",
                  color: "hsl(142, 70%, 55%)",
                }}
              >
                {userName}
              </div>
            )}
            <div
              className="font-mono text-[10px] font-semibold tracking-wider px-3 py-1.5 rounded-full border flex items-center gap-1.5"
              style={{
                background: `${phaseColor}11`,
                borderColor: `${phaseColor}33`,
                color: phaseColor,
                animation: isCrystallized ? "pulse 2s ease-in-out infinite" : "none",
              }}
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: phaseColor, animation: isCrystallized ? "none" : "pulse 1.5s ease infinite" }}
              />
              {phase === "collecting" ? "SAMMELN" : phase === "forming" ? "FORMEN" : phase === "stabilizing" ? "STABILISIEREN" : "✦ KRISTALLISIERT"}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-xl flex">
          {(["feed", "identity"] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="flex-1 py-2 font-mono text-xs font-semibold tracking-wider uppercase transition-all border-b-2"
              style={{
                color: tab === t ? "hsl(45, 90%, 55%)" : "hsl(var(--muted-foreground))",
                borderBottomColor: tab === t ? "hsl(45, 90%, 55%)" : "transparent",
              }}
            >
              {t === "feed" ? "Feed" : "E-Identity"}
            </button>
          ))}
        </div>
      </header>

      {/* Phase progress bar */}
      <div className="mx-auto max-w-xl px-4">
        <div className="h-0.5 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: phase === "collecting" ? "15%" : phase === "forming" ? "35%" : phase === "stabilizing" ? `${35 + Math.min(65, stableCount / STABILITY_SNAPSHOTS * 65)}%` : "100%",
              background: `linear-gradient(90deg, ${phaseColor}88, ${phaseColor})`,
              boxShadow: `0 0 12px ${phaseColor}44`,
            }}
          />
        </div>
      </div>

      <div className="mx-auto max-w-xl px-4 py-3 pb-24">
        {/* Identity Banner */}
        {isCrystallized && (
          <IdentityBanner
            identityState={identityState}
            userName={userName}
            matchScore={matchScore}
            matchType={matchType}
            knownCount={knownCount}
          />
        )}

        {/* FEED TAB */}
        {tab === "feed" && (
          <div>
            {!isCrystallized && (
              <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />
            )}

            {/* Compose */}
            <div className="rounded-xl border border-border bg-card/50 p-4 mb-3">
              <textarea
                value={compose}
                onChange={e => setCompose(e.target.value)}
                placeholder={
                  isCrystallized && identityState === "recognized"
                    ? `Poste als ${userName}…`
                    : "Interagiere natürlich — deine Verhaltens-DNA formt sich…"
                }
                rows={3}
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none leading-relaxed"
              />
              <div className="flex items-center justify-between mt-2">
                <span className="font-mono text-[10px] text-muted-foreground">
                  {proof?.events ?? 0} events · {proof?.signalCount ?? 0} signals · {Math.floor(proof?.elapsed ?? 0)}s
                </span>
                <button
                  className="font-mono text-xs font-semibold rounded-lg px-5 py-1.5 transition-all"
                  style={{
                    background: isCrystallized ? "linear-gradient(135deg, hsl(45, 90%, 55%), hsl(45, 80%, 60%))" : "hsl(var(--muted))",
                    color: isCrystallized ? "hsl(220, 20%, 4%)" : "hsl(var(--muted-foreground))",
                    opacity: isCrystallized ? 1 : 0.5,
                    cursor: isCrystallized ? "pointer" : "default",
                  }}
                >
                  {isCrystallized ? `Poste als ${userName} ✦` : "Identität formt sich…"}
                </button>
              </div>
            </div>

            {/* Mini Chladni in feed */}
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card/30 p-3 mb-3" style={{ borderColor: "hsla(45, 90%, 55%, 0.06)" }}>
              <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={56} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold" style={{ color: "hsl(30, 30%, 70%)" }}>E-DNA Pattern</span>
                  <span className="font-mono text-[10px] font-semibold tracking-wider" style={{ color: phaseColor }}>
                    {phase.toUpperCase()}
                  </span>
                </div>
                {proof?.hash && (
                  <div className="font-mono text-[11px] tracking-wider mt-0.5" style={{ color: "hsl(45, 90%, 55%)", opacity: 0.8 }}>
                    {proof.hash}
                  </div>
                )}
                <div className="font-mono text-[10px] text-muted-foreground mt-0.5">
                  {isCrystallized && identityState === "recognized" ? `✦ ${userName} — I know you`
                    : isCrystallized && identityState === "new" ? `✦ ${userName} — Identität geboren`
                    : "Pattern evolving — interagiere natürlich"}
                </div>
              </div>
            </div>

            {MOCK_POSTS.map(post => (
              <PostCard key={post.id} post={post} getClassColor={getClassColor} />
            ))}

            <div className="text-center py-8 text-muted-foreground font-mono text-[11px] leading-loose border-t border-border mt-3">
              <p>Deine Verhaltens-DNA braucht Zeit zum Kristallisieren.</p>
              <p>Scrolle. Lies. Tippe. Like. Pausiere. Denke.</p>
              <p>Das System beobachtet deinen Rhythmus, nicht deinen Inhalt.</p>
              <p>Wenn dein Muster stabil wird — wirst du unverwechselbar.</p>
            </div>
          </div>
        )}

        {/* IDENTITY TAB */}
        {tab === "identity" && (
          <div className="flex flex-col items-center pt-3">
            <CrystallizationStatus phase={phase} requirements={requirements} stability={stableCount} />

            {/* Large Chladni */}
            <div className="relative my-4">
              <div
                className="rounded-xl overflow-hidden relative"
                style={{
                  border: `1px solid ${phaseColor}${isCrystallized ? "40" : "15"}`,
                  boxShadow: isCrystallized ? `0 0 30px ${phaseColor}15` : "none",
                  transition: "all 1s",
                }}
              >
                <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={300} />
                {!isCrystallized && (
                  <div className="absolute inset-0 pointer-events-none overflow-hidden">
                    <div
                      className="w-full h-[40%]"
                      style={{
                        background: `linear-gradient(transparent, ${phaseColor}08, transparent)`,
                        animation: "scanline 3s linear infinite",
                      }}
                    />
                  </div>
                )}
              </div>
              {proof?.hash && (
                <div className="absolute bottom-2.5 left-0 right-0 text-center">
                  <span className="bg-background/90 px-3 py-1 rounded-lg font-mono text-[11px] tracking-widest" style={{ color: "hsl(45, 90%, 55%)" }}>
                    {proof.hash}
                  </span>
                </div>
              )}
              {/* Corner brackets */}
              {[
                { left: 0, top: 0, bT: true, bL: true },
                { right: 0, top: 0, bT: true, bR: true },
                { left: 0, bottom: 0, bB: true, bL: true },
                { right: 0, bottom: 0, bB: true, bR: true },
              ].map((c, i) => (
                <div
                  key={i}
                  className="absolute w-3.5 h-3.5"
                  style={{
                    left: c.left, right: c.right, top: c.top, bottom: c.bottom,
                    borderTop: c.bT ? `2px solid ${phaseColor}40` : "none",
                    borderBottom: c.bB ? `2px solid ${phaseColor}40` : "none",
                    borderLeft: c.bL ? `2px solid ${phaseColor}40` : "none",
                    borderRight: c.bR ? `2px solid ${phaseColor}40` : "none",
                  }}
                />
              ))}
            </div>

            {/* Crystallized badge */}
            {isCrystallized && identityState !== "scanning" && (
              <div
                className="flex flex-col items-center gap-1 px-7 py-3 rounded-2xl mb-4 border"
                style={{
                  background: identityState === "recognized" ? "hsla(142, 70%, 55%, 0.08)" : "hsla(45, 90%, 55%, 0.08)",
                  borderColor: identityState === "recognized" ? "hsla(142, 70%, 55%, 0.2)" : "hsla(45, 90%, 55%, 0.2)",
                }}
              >
                <div className="flex items-center gap-2">
                  <span className="text-xl">✦</span>
                  <span className="font-mono text-sm font-bold tracking-wider" style={{ color: identityState === "recognized" ? "hsl(142, 70%, 55%)" : "hsl(45, 90%, 55%)" }}>
                    {identityState === "recognized" ? `HALLO ${userName.toUpperCase()}` : `WILLKOMMEN ${userName.toUpperCase()}`}
                  </span>
                </div>
                {identityState === "recognized" && (
                  <span className="text-xs font-semibold italic" style={{ color: "hsl(142, 70%, 55%)" }}>I know you.</span>
                )}
                {matchType === "cross-device" && (
                  <span className="font-mono text-[9px] tracking-wider" style={{ color: "hsl(210, 70%, 65%)" }}>
                    CROSS-DEVICE · {Math.round(matchScore * 100)}%
                  </span>
                )}
              </div>
            )}

            {/* Stats */}
            <div className="flex justify-center gap-6 mb-5">
              {[
                { label: "Events", value: proof?.events ?? 0, color: "hsl(var(--muted-foreground))" },
                { label: "Signals", value: proof?.signalCount ?? 0, color: "hsl(45, 90%, 55%)" },
                { label: "Stabilität", value: `${Math.min(stableCount, STABILITY_SNAPSHOTS)}/${STABILITY_SNAPSHOTS}`, color: stableCount >= STABILITY_SNAPSHOTS ? "hsl(142, 70%, 55%)" : "hsl(210, 70%, 65%)" },
                { label: "Zeit", value: `${Math.floor(proof?.elapsed ?? 0)}s`, color: "hsl(var(--muted-foreground))" },
              ].map((s, i) => (
                <div key={i} className="text-center">
                  <div className="font-mono text-lg font-bold" style={{ color: s.color }}>{s.value}</div>
                  <div className="font-mono text-[9px] tracking-wider uppercase text-muted-foreground mt-0.5">{s.label}</div>
                </div>
              ))}
            </div>

            {/* Signal analysis */}
            <div className="w-full rounded-xl border border-border bg-card/50 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-mono text-[11px] font-semibold tracking-wider uppercase" style={{ color: "hsl(30, 30%, 70%)" }}>
                  Live Signal-Analyse
                </span>
                <span className="font-mono text-[9px] text-muted-foreground">● CORE · ○ device</span>
              </div>
              <SignalGrid signals={proof?.signals ?? {}} getClassColor={getClassColor} />
            </div>

            <input
              type="text"
              placeholder="Tippe um dein Muster zu formen…"
              className="w-full max-w-[360px] mt-4 bg-card/30 border border-border rounded-xl text-sm px-4 py-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-accent/30"
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur-xl border-t border-border py-2.5 text-center font-mono text-[9px] tracking-widest text-muted-foreground">
        Human Proof by @sebklaey · EDNA-1 Behavioral Kymatik · {knownCount} im Vault
      </div>
    </div>
  );
}

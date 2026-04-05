import { useEdna } from "@/hooks/useEdna";
import ChladniVisualizer from "@/components/ChladniVisualizer";
import HumanProofBadge from "@/components/HumanProofBadge";
import SignalGrid from "@/components/SignalGrid";
import PostCard from "@/components/PostCard";
import { Shield, Fingerprint, Zap, Hash } from "lucide-react";

const MOCK_POSTS = [
  { id: 1, author: "cypher_anon", handle: "@cyph3r", content: "Dezentrale Identität braucht keine Passwörter. Dein Verhalten IST dein Schlüssel. EDNA beweist es.", time: "2m", likes: 42, replies: 7, reposts: 12, humanScore: 0.95 },
  { id: 2, author: "zero_trace", handle: "@0xtrace", content: "Gerade mein Chladni-Muster erzeugt. Faszinierend wie einzigartig die Schwingungen sind — wie ein digitaler Fingerabdruck aus reinem Verhalten.", time: "8m", likes: 28, replies: 3, reposts: 5, humanScore: 0.87 },
  { id: 3, author: "node_runner", handle: "@noderun", content: "Bots werden immer besser. Aber sie können eines nicht: echtes menschliches Zögern, die kleinen Pausen zwischen den Gedanken. EDNA sieht das.", time: "15m", likes: 63, replies: 11, reposts: 19, humanScore: 0.92 },
  { id: 4, author: "data_ghost", handle: "@d4t4gh0st", content: "Privacy first. Keine Daten verlassen dein Gerät. Die Analyse passiert lokal. So muss es sein.", time: "23m", likes: 17, replies: 2, reposts: 4, humanScore: 0.78 },
  { id: 5, author: "signal_flux", handle: "@sigflux", content: "Wer glaubt CAPTCHAs wären die Zukunft hat noch nie Chladni-Resonanz gesehen. Mathematik > Bilderrätsel.", time: "31m", likes: 91, replies: 14, reposts: 31, humanScore: 0.88 },
  { id: 6, author: "suspect_entity", handle: "@s_ent1ty", content: "Buy followers now! Best prices! DM for details!!!", time: "45m", likes: 0, replies: 0, reposts: 0, humanScore: 0.12 },
];

export default function Index() {
  const { proof, modes, field, getClassColor } = useEdna();
  const confidence = proof?.confidence ?? 0;

  return (
    <div className="min-h-screen bg-background scanline">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Fingerprint size={20} className="text-primary text-glow" />
            <span className="font-mono text-sm font-bold tracking-wider text-primary text-glow">EDNA</span>
            <span className="font-mono text-[10px] text-muted-foreground ml-1">v2.0</span>
          </div>
          <HumanProofBadge proof={proof} getClassColor={getClassColor} />
        </div>
      </header>

      {/* Chladni Identity - always visible */}
      <div className="border-b border-border px-4 py-4 lg:hidden">
        <div className="mx-auto max-w-6xl">
          <div className="rounded-lg border border-border bg-card p-4 border-glow">
            <div className="flex items-center gap-2 mb-3">
              <Shield size={14} className="text-accent text-glow-accent" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                Deine Kymatik-Identität
              </span>
            </div>
            <div className="flex justify-center">
              <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={260} />
            </div>
            <div className="mt-3 text-center">
              <span className="font-mono text-[10px] text-muted-foreground">
                Schwingungsmuster aus {proof?.events ?? 0} Verhaltens-Events
              </span>
            </div>
            {proof?.hash && (
              <div className="mt-2 rounded bg-secondary/50 px-2 py-1 text-center font-mono text-[10px] text-accent">
                {proof.hash}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl flex">
        {/* Main Feed */}
        <main className="flex-1 border-r border-border">
          {/* Compose */}
          <div className="border-b border-border px-4 py-3">
            <div className="flex gap-3">
              <div className="h-10 w-10 shrink-0 rounded-full border border-primary/30 flex items-center justify-center">
                <Zap size={16} className="text-primary" />
              </div>
              <div className="flex-1">
                <textarea
                  placeholder="Was passiert im Netzwerk?"
                  className="w-full resize-none bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                  rows={2}
                />
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-1.5">
                    <HumanProofBadge proof={proof} getClassColor={getClassColor} compact />
                    {proof?.hash && (
                      <span className="font-mono text-[9px] text-muted-foreground">
                        <Hash size={8} className="inline" />{proof.hash.slice(5, 13)}
                      </span>
                    )}
                  </div>
                  <button className="rounded-md bg-primary px-4 py-1.5 font-mono text-xs font-semibold text-primary-foreground transition-all hover:shadow-[var(--glow-primary)]">
                    Senden
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Posts */}
          {MOCK_POSTS.map(post => (
            <PostCard key={post.id} post={post} getClassColor={getClassColor} />
          ))}
        </main>

        {/* Right Sidebar - large screens */}
        <aside className="hidden lg:block w-80 px-4 py-4 space-y-4">
          {/* Chladni Identity */}
          <div className="rounded-lg border border-border bg-card p-4 border-glow">
            <div className="flex items-center gap-2 mb-3">
              <Shield size={14} className="text-accent text-glow-accent" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                Deine Kymatik-Identität
              </span>
            </div>
            <div className="flex justify-center">
              <ChladniVisualizer modes={modes} field={field} confidence={confidence} size={260} />
            </div>
            <div className="mt-3 text-center">
              <span className="font-mono text-[10px] text-muted-foreground">
                Schwingungsmuster aus {proof?.events ?? 0} Verhaltens-Events
              </span>
            </div>
            {proof?.hash && (
              <div className="mt-2 rounded bg-secondary/50 px-2 py-1 text-center font-mono text-[10px] text-accent">
                {proof.hash}
              </div>
            )}
          </div>

          {/* Signal Analysis */}
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <Zap size={14} className="text-primary" />
              <span className="font-mono text-xs font-semibold uppercase tracking-wider text-primary">
                Signal-Analyse
              </span>
            </div>
            <SignalGrid signals={proof?.signals ?? {}} getClassColor={getClassColor} />
          </div>

          {/* Info */}
          <div className="rounded-lg border border-border bg-card p-3">
            <p className="font-mono text-[10px] text-muted-foreground leading-relaxed">
              EDNA erkennt menschliches Verhalten durch 16 Echtzeit-Signale. 
              Keine Daten verlassen dein Gerät. Deine Interaktionen erzeugen 
              ein einzigartiges Chladni-Schwingungsmuster — dein kryptographischer Beweis.
            </p>
            <div className="mt-2 flex items-center gap-1">
              <span className="font-mono text-[9px] text-muted-foreground">Bewege dich, tippe, scrolle — beobachte dein Muster.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

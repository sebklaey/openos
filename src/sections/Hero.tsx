import { useEdna } from '@/hooks/useEdna'

const CLASS_LABEL: Record<string, string> = {
  gathering_data: 'GATHERING DATA',
  bot: 'BOT',
  likely_bot: 'LIKELY BOT',
  uncertain: 'UNCERTAIN',
  likely_human: 'LIKELY HUMAN',
  human_verified: 'HUMAN VERIFIED',
}

export function classColor(c: string): string {
  if (c === 'human_verified') return 'text-aqua'
  if (c === 'likely_human') return 'text-aqua/80'
  if (c === 'uncertain') return 'text-violet'
  if (c === 'gathering_data') return 'text-muted-foreground'
  return 'text-ember'
}

export default function Hero() {
  const proof = useEdna(250)
  const confidence = proof?.confidence ?? 0
  const pct = Math.round(confidence * 100)
  const classification = proof?.classification ?? 'gathering_data'

  const r = 100
  const c = 2 * Math.PI * r
  const offset = c * (1 - confidence)

  return (
    <section id="top" className="relative overflow-hidden pt-16">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 50% at 78% 18%, rgba(37,99,235,0.08), transparent 65%), radial-gradient(ellipse 45% 35% at 92% 45%, rgba(124,58,237,0.05), transparent 60%), radial-gradient(ellipse 40% 30% at 60% 80%, rgba(6,182,212,0.05), transparent 60%)',
        }}
      />
      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-16 md:px-8 md:pb-24 md:pt-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">
              EDNA-1 · Enhanced Detection &amp; Neural Analysis
            </p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-[1.05] tracking-tight text-onyx sm:text-5xl lg:text-6xl">
              Let AI feel the human behind the screen.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
              EDNA is a behavioral-biometric human sensoric engine that runs 100% on the user's
              device. Sixteen live channels turn mouse, touch, typing and motion into an
              AI-readable signal vector — presence, attention, hesitation — so AI systems can
              read the human behind the session and adapt to the nature of the person,
              without a single byte leaving the device.
            </p>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
              Built for AI providers · MCP · API · SDK · PWA
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="https://github.com/sebklaey/EDNA"
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md bg-azure px-6 py-3.5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-white shadow-[0_1px_2px_rgba(37,99,235,0.35),inset_0_1px_0_rgba(255,255,255,0.25)] transition-colors hover:bg-[#1D4ED8]"
              >
                Get the Engine
              </a>
              <a
                href="#verify"
                className="rounded-md border border-border bg-white px-6 py-3.5 font-mono text-xs uppercase tracking-[0.12em] text-onyx transition-colors hover:border-azure/50 hover:text-azure"
              >
                Verify It Yourself
              </a>
            </div>
            <p className="mt-5 font-mono text-[11px] leading-relaxed text-muted-foreground">
              Free for evaluation &amp; testing. Commercial licensing:{' '}
              <a href="mailto:sebklay@me.com" className="text-azure hover:underline">sebklay@me.com</a> — EPCAL-1.0.
            </p>
          </div>

          <div className="flex flex-col items-center">
            <div
              className="relative rounded-full bg-white p-3 shadow-[0_10px_40px_-12px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-border"
              role="img"
              aria-label={`Live Human Confidence Score: ${pct} percent`}
            >
              <svg width="240" height="240" viewBox="0 0 240 240" className="-rotate-90">
                <defs>
                  <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="55%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#06B6D4" />
                  </linearGradient>
                </defs>
                <circle cx="120" cy="120" r={r} fill="none" stroke="#E5EAF3" strokeWidth="3" />
                <circle
                  cx="120"
                  cy="120"
                  r={r}
                  fill="none"
                  stroke={pct >= 99 ? '#06B6D4' : 'url(#gaugeGrad)'}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={offset}
                  className="gauge-ring"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-display text-6xl font-bold tabular-nums text-onyx">
                  {pct}
                  <span className="text-2xl text-muted-foreground">%</span>
                </span>
                <span className={`mt-2 font-mono text-[10px] uppercase tracking-[0.2em] ${classColor(classification)}`}>
                  {CLASS_LABEL[classification] ?? classification}
                </span>
              </div>
            </div>
            <p className="mt-6 max-w-xs text-center font-mono text-[11px] leading-relaxed text-muted-foreground">
              This score is you — move, scroll and type. Computed locally, updated live.
            </p>
            <div className="mt-6 grid w-full max-w-xs grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border shadow-sm">
              {[
                { k: 'EVENTS', v: String(proof?.eventCount ?? 0) },
                { k: 'ELAPSED', v: `${Math.floor(proof?.elapsed ?? 0)}s` },
                { k: 'SIGNALS', v: String(proof?.signalCount ?? 0) },
              ].map((s) => (
                <div key={s.k} className="bg-white px-3 py-3 text-center">
                  <div className="font-display text-lg font-bold tabular-nums text-onyx">{s.v}</div>
                  <div className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.15em] text-muted-foreground">
                    {s.k}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-border bg-border shadow-sm sm:grid-cols-3 md:mt-24">
          {[
            { v: '0 bytes', k: 'leave the device — no server, no API keys, no tracking' },
            { v: '16 signals', k: 'of behavioral biometrics, scored in real time' },
            { v: '99%+', k: 'confidence after 30–90 seconds of normal usage' },
          ].map((s) => (
            <div key={s.v} className="bg-white px-6 py-6">
              <div className="font-display text-2xl font-bold text-azure">{s.v}</div>
              <div className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.k}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

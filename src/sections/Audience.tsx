const AUDIENCES = [
  {
    who: 'AI Providers & Labs',
    examples: 'Google AI · Kimi · assistant platforms',
    gain: 'Give your model a live human-context signal: presence, attention, hesitation, confidence. The AI stops guessing who is on the other side — it senses them. From a responding AI to a perceiving AI.',
  },
  {
    who: 'Product & Platform Teams',
    examples: 'social, fintech, marketplaces, gaming',
    gain: 'Ambient behavioral sensing that needs no puzzles and no interruptions. The human-context vector builds silently while people simply use your product — and your AI uses it to adapt tone, pacing and assistance to the person in real time.',
  },
  {
    who: 'Web3 & Identity Builders',
    examples: 'DAOs, airdrops, governance, wallets',
    gain: 'One-human-one-voice continuity without doxxing. Behavioral profiles — shared only as non-personalized cryptographic hash patterns — separate individual humans from coordinated scripts.',
  },
  {
    who: 'Security & Trust Teams',
    examples: 'anti-fraud, anti-abuse, trust & safety',
    gain: 'Real-time bot classification from 16 independent behavioral channels — with no new data liability, because nothing raw ever reaches your servers.',
  },
]

export default function Audience() {
  return (
    <section id="audience" className="border-t border-border bg-sand">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Who It Is For</p>
        <h2 className="mt-4 max-w-3xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          From a responding AI to a perceiving AI.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
          Today, an AI assistant knows what you type — nothing else. EDNA gives AI systems a
          second channel: the physical texture of the human behind the session. When a model can
          sense that a real person is present, how fluidly they move, when they hesitate and
          where they struggle, interaction quality changes overnight. Interfaces adapt in real
          time, assistance becomes anticipatory, and the user experience shifts from operating a
          tool to being understood by a perceiving AI.
        </p>

        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-2">
          {AUDIENCES.map((a) => (
            <div key={p_key(a.who)} className="bg-card p-6 md:p-8">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-azure">{a.examples}</p>
              <h3 className="mt-2 font-display text-xl font-bold text-onyx">{a.who}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">{a.gain}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function p_key(s: string) {
  return s
}

const PILLARS = [
  {
    n: '01',
    title: 'Human Sensing',
    question: 'Is a human present — and how do they feel right now?',
    desc: 'Sixteen behavioral channels produce a live presence-and-engagement score (0–99.9%) that grows with every interaction. The AI\u2019s window into the person on the other side.',
    tag: 'LIVE IN PRODUCTION',
    tagColor: 'text-aqua border-aqua/30',
  },
  {
    n: '02',
    title: 'Behavior Recognition',
    question: 'Is this behavior human or machine?',
    desc: 'Statistical classification across 16 channels plus synthetic-cadence anomaly detection. Verified against published vectors: signature and cheap-evasion bots are caught; statistical mimicry is a documented open boundary (challenge-response v1.1).',
    tag: 'LIVE IN PRODUCTION',
    tagColor: 'text-aqua border-aqua/30',
  },
  {
    n: '03',
    title: 'Identity Continuity',
    question: 'Is this the same human as before?',
    desc: 'Behavioral profile comparison across sessions — continuity without identity documents. Compared only via non-personalized cryptographic hash patterns. Target: 95%+ after weeks of data.',
    tag: 'LIVE · EDNA ID',
    tagColor: 'text-azure border-azure/30',
  },
]

export default function Pillars() {
  return (
    <section id="pillars" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">The Sensoric Core</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          Three layers of human understanding.
        </h2>

        <div className="mt-12">
          {PILLARS.map((p) => (
            <div
              key={p.n}
              className="grid gap-3 border-t border-border py-8 md:grid-cols-[70px_1fr_1.4fr] md:gap-8 md:py-10"
            >
              <span className="font-mono text-sm text-azure">{p.n}</span>
              <div>
                <h3 className="font-display text-xl font-bold text-onyx md:text-2xl">{p.title}</h3>
                <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  {p.question}
                </p>
              </div>
              <div>
                <p className="max-w-md text-sm leading-relaxed text-muted-foreground md:text-base">{p.desc}</p>
                <span
                  className={`mt-3 inline-block rounded-full border px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] ${p.tagColor}`}
                >
                  {p.tag}
                </span>
              </div>
            </div>
          ))}
          <div className="border-t border-border" />
        </div>
      </div>
    </section>
  )
}

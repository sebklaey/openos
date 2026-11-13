const STOPS = [
  {
    n: '01',
    title: 'Overview',
    desc: 'You are here. Watch the live console score your own behavior in real time — move, scroll, type and see the Human Confidence respond. 100% on-device.',
    href: '#demo',
    cta: 'Jump to live console',
    current: true,
  },
  {
    n: '02',
    title: 'Self-Test',
    desc: 'Independent verification console. Replay the published human and bot test vectors against the unmodified engine — in your browser, no install.',
    href: './verify/',
    cta: 'Run the self-test',
  },
  {
    n: '03',
    title: 'Sensor Bridge',
    desc: 'Stream live human sensoric to your AI via MCP — production endpoint. Typing bursts, pauses, corrections and writing dynamics become an AI-readable context.',
    href: './sensor/',
    cta: 'Open the bridge',
  },
  {
    n: '04',
    title: 'EDNA ID Chain',
    desc: 'Chladni continuity chain: a device-bound, append-only hash chain that lets AI perceive how a human evolves, verify humanness continuously and recognize the same human again.',
    href: './chain/',
    cta: 'Grow a chain',
  },
  {
    n: '05',
    title: 'Field Test',
    desc: 'Contribute a real session to the runtime validation study — organic interaction, challenges included, anonymized results published openly.',
    href: './field-test/',
    cta: 'Join the field test',
  },
]

export default function DemoTour() {
  return (
    <section id="tour" className="border-t border-border bg-sand/40">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Demo Tour</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          Five stations. Try everything yourself.
        </h2>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground">
          Every station runs live in your browser — nothing is simulated, nothing leaves your
          device. Start anywhere; the tour menu follows you on every page.
        </p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {STOPS.map((s) => (
            <a
              key={s.n}
              href={s.href}
              className={
                'group flex flex-col rounded-xl border bg-white/70 p-6 backdrop-blur-sm transition-all ' +
                (s.current
                  ? 'border-violet/40 shadow-[0_8px_30px_rgba(124,58,237,0.12)]'
                  : 'border-border hover:-translate-y-0.5 hover:border-azure/50 hover:shadow-[0_12px_36px_rgba(37,99,235,0.10)]')
              }
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-azure">{s.n}</span>
                {s.current && (
                  <span className="rounded-full border border-violet/40 bg-violet/10 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.15em] text-violet">
                    You are here
                  </span>
                )}
              </div>
              <h3 className="mt-4 font-display text-xl font-bold text-onyx">{s.title}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{s.desc}</p>
              <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-azure">
                {s.cta}
                <span className="transition-transform group-hover:translate-x-0.5">→</span>
              </span>
            </a>
          ))}

          <div className="flex flex-col justify-center rounded-xl border border-dashed border-azure/30 bg-gradient-to-br from-azure/5 via-violet/5 to-aqua/5 p-6">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-aqua">Main live production</p>
            <p className="mt-3 font-display text-lg font-bold text-onyx">
              All product usage is paid — credits or annual licenses via Stripe.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Buy on{' '}
              <a href="https://openos.space" className="text-azure underline decoration-azure/40 underline-offset-4 hover:text-onyx">
                openos.space
              </a>{' '}
              · license contracts &amp; inquiries:{' '}
              <a href="mailto:contact@openos.space" className="text-azure underline decoration-azure/40 underline-offset-4 hover:text-onyx">
                contact@openos.space
              </a>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

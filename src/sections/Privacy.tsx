const FACTS = [
  {
    k: '100% on-device',
    v: 'All capture, scoring and classification happens in the user\u2019s browser sandbox. EDNA has no server, no API keys, no analytics, no cookies.',
  },
  {
    k: 'Zero raw biometrics',
    v: 'No keystroke content, no pointer paths, no motion data ever leave the device. There is nothing to leak, sell or subpoena.',
  },
  {
    k: 'Hash patterns only',
    v: 'When a proof must be shared, the device emits only non-personalized cryptographic hash patterns of the behavioral profile — irreversible, unlinkable, revocable.',
  },
  {
    k: 'Consent visible',
    v: 'The Human Proof Seal is always on screen. Users see that measurement happens, what the score is, and stay in control of the session.',
  },
]

export default function Privacy() {
  return (
    <section id="privacy" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Privacy Architecture</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          100% local. By architecture, not by policy.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Behavioral biometrics usually means shipping intimate data to someone else's cloud.
          EDNA inverts the model: measurement happens entirely on the user's device, so privacy
          for biometric user information is guaranteed structurally — not promised contractually.
        </p>

        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
          {FACTS.map((f) => (
            <div key={f.k} className="bg-card p-6 md:p-8">
              <h3 className="font-display text-lg font-bold text-azure">{f.k}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">{f.v}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-lg border border-border bg-card px-6 py-5">
          <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
            <span className="text-onyx">DATA FLOW&nbsp;&nbsp;→</span>&nbsp;&nbsp;device captures
            signals → engine scores locally → optional proof export as hash pattern → servers and
            AI models receive scores and hashes, never raw behavior.
          </p>
        </div>
      </div>
    </section>
  )
}

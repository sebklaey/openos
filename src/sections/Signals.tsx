const SIGNALS = [
  ['Timing Distribution', 'Human keystroke and click intervals follow a log-normal distribution. Bots produce uniform or perfectly regular timing.'],
  ['Path Curvature', 'Human mouse movements have organic curves and wobble. Bots move in straight lines or perfect arcs.'],
  ['Speed Variation', 'Humans accelerate and decelerate unpredictably. Bots maintain constant velocity.'],
  ['Scroll Behavior', 'Humans read, pause, scroll back. Bots scroll at constant speed without pausing.'],
  ['Device Motion', 'Gyroscope data proves a physical device held in a human hand. No device, no human.'],
  ['Reading Pauses', 'The duration between scroll events reveals whether someone is actually reading.'],
  ['Interaction Map', 'Where a user taps or clicks varies naturally. Bots hit the same coordinates.'],
  ['Contact Area', 'Touch radius varies with finger pressure. Bots produce zero or constant radius.'],
  ['Click Duration', 'How long a finger or button stays down varies for humans. Bots are uniform.'],
  ['Corrections', 'Humans delete and retype. Bots don\'t make mistakes.'],
  ['Typing Bursts', 'Human typing comes in bursts of varying length. Bots type at constant rates.'],
  ['Natural Drift', 'Human behavior shifts over a session — fatigue, attention. Bot behavior is stationary.'],
  ['Autocorrelation', 'Sequential human actions are mildly correlated. Bots show zero or perfect correlation.'],
  ['Timing Entropy', 'Human timing has moderate entropy. Bots are either too ordered or too random.'],
  ['Motion Character', 'Swipe velocity patterns are unique to each human.'],
  ['Event Rate', 'Humans produce 0.5–50 events per second. Bots often exceed 60+.'],
]

export default function Signals() {
  return (
    <section id="signals" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Behavioral Biometrics</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          Sixteen channels of human behavior.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Every human leaves a behavioral texture on the screen — timing, movement, touch,
          rhythm, hesitation. EDNA turns that texture into a live, machine-readable vector for
          AI systems: a weighted consensus of all active channels that quantifies presence,
          attention and engagement as the session unfolds.
        </p>

        <div className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {SIGNALS.map(([name, desc], i) => (
            <div key={name} className="bg-card p-5 transition-colors hover:bg-secondary/50">
              <span className="font-mono text-[10px] tabular-nums text-azure">
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-2 font-display text-sm font-bold text-onyx">{name}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

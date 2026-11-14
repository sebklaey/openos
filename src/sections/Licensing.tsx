const FREE_FEATURES = [
  'Evaluate and test the full engine — all 16 signals',
  'Non-commercial, non-production use only',
  'Human Proof Seal required in every deployment',
  'Live verification console and deterministic checks on openos.space',
  'Not permitted: commercial or production use',
]

const CREDIT_FEATURES = [
  'Production and enterprise deployment',
  'Built for AI providers — MCP, API, SDK, PWA',
  'Pay per use — €0.01 per MCP tool call, no contracts, no tiers',
  'Credit packs from 100 up to 100,000,000,000 per purchase',
  'Auto top-up — your balance never runs dry',
]

function Check({ ok }: { ok: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      className={`mt-0.5 shrink-0 ${ok ? 'text-aqua' : 'text-ember'}`}
      aria-hidden="true"
    >
      {ok ? (
        <path d="M2 7.5L5.5 11L12 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  )
}

export default function Licensing() {
  return (
    <section id="licensing" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Pricing · Credits only</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          One currency: credits.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          No license contracts, no tiers, no sales calls. All product usage (MCP / API / SDK / PWA) is
          paid per use with credits — <span className="text-onyx">€0.01 per MCP tool call</span>, new
          accounts start with <span className="text-onyx">100 credits free</span>. Buy a pack once or let
          auto top-up keep you running — official site{' '}
          <a href="https://openos.space" className="text-azure hover:underline">openos.space</a>.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* GitHub */}
          <div className="flex flex-col rounded-lg border border-azure/40 bg-card p-7 shadow-sm md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-bold text-onyx">Get the engine on GitHub</h3>
              <span className="rounded-full border border-aqua/40 bg-aqua/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-aqua">
                Live Mode
              </span>
            </div>
            <ul className="mt-6 flex-1 space-y-3">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                  <Check ok={!f.startsWith('Not permitted')} />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href="#integrate"
              className="mt-8 rounded-md bg-azure px-6 py-3.5 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#1D4ED8]"
            >
              Integrate the engine
            </a>
          </div>

          {/* Production & Enterprise — credits only */}
          <div className="relative flex flex-col overflow-hidden rounded-lg border border-border bg-card p-7 shadow-sm md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-bold text-onyx">Production &amp; Enterprise</h3>
              <span className="rounded-full border border-violet/40 bg-violet/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-violet">
                Credits only
              </span>
            </div>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
              Commercial use · pay per use · no license contracts
            </p>
            <ul className="mt-6 flex-1 space-y-3">
              {CREDIT_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                  <Check ok />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href="/app#billing"
              className="mt-8 rounded-md border border-azure bg-white px-6 py-3.5 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-azure transition-colors hover:bg-azure/5"
            >
              Account &amp; Billing →
            </a>
          </div>
        </div>

        <div className="mt-8 flex items-center rounded-lg border border-border bg-card px-6 py-5 shadow-sm">
          <p className="text-sm leading-relaxed text-muted-foreground">
            <span className="text-onyx">Every deployment displays the Human Proof Seal</span>{' '}
            — attribution, rendered live by the engine itself.
          </p>
        </div>
      </div>
    </section>
  )
}

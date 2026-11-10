const FREE_FEATURES = [
  'Read, evaluate and test the open-source engine — all 16 signals',
  'Full source, test vectors and verification harness on GitHub',
  'Human Proof Seal required in every deployment',
  'Not product usage: MCP / API / SDK / PWA are paid',
  'Not permitted: commercial or production use without a license',
]

const COMMERCIAL_FEATURES = [
  'Production and enterprise deployment',
  'Built for AI providers — MCP, API, SDK, PWA',
  'Per-license contracts, tailored to your deployment',
  'Direct written agreement with the licensor',
  'Official contact for license contracts & inquiries: sebklay@me.com',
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
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Licensing · EPCAL-1.0</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          Protected by copyright. Licensed for business.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          EDNA-1 is the exclusive intellectual property of Sebastian Kläy, published under the
          EDNA-1 Proprietary Commercial &amp; Acquisition License (EPCAL-1.0). Main live
          production since v1.4.1-main.1: all product usage is paid via credits or annual
          licenses (Stripe). Engine evaluation stays free — contact{' '}
          <a href="mailto:sebklay@me.com" className="text-azure hover:underline">sebklay@me.com</a>.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* Open-source evaluation */}
          <div className="flex flex-col rounded-lg border border-azure/40 bg-card p-7 shadow-sm md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-bold text-onyx">Engine Evaluation</h3>
              <span className="rounded-full border border-aqua/40 bg-aqua/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-aqua">
                Available now
              </span>
            </div>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
              Reading, testing &amp; evaluating · €0
            </p>
            <ul className="mt-6 flex-1 space-y-3">
              {FREE_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                  <Check ok={!f.startsWith('Not permitted')} />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href="https://github.com/sebklaey/EDNA"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 rounded-md bg-azure px-6 py-3.5 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#1D4ED8]"
            >
              Get the Engine on GitHub
            </a>
          </div>

          {/* Commercial */}
          <div className="relative flex flex-col overflow-hidden rounded-lg border border-border bg-card p-7 shadow-sm md:p-8">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-2xl font-bold text-onyx">Commercial</h3>
              <span className="rounded-full border border-violet/40 bg-violet/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-violet">
                License contract required
              </span>
            </div>
            <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground">
              Production &amp; enterprise · per-license contracts
            </p>
            <ul className="mt-6 flex-1 space-y-3">
              {COMMERCIAL_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground">
                  <Check ok />
                  {f}
                </li>
              ))}
            </ul>
            <a
              href="https://openos.space"
              className="mt-8 rounded-md border border-azure bg-white px-6 py-3.5 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-azure transition-colors hover:bg-azure/5"
            >
              Buy on openos.space →
            </a>
            <p className="mt-3 text-center font-mono text-[10px] text-muted-foreground">
              Credits &amp; annual licenses via Stripe · sebklay@me.com for contracts
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-card px-6 py-5 shadow-sm md:flex-row md:items-center">
          <p className="text-sm leading-relaxed text-muted-foreground">
            <span className="text-onyx">Every deployment must display the Human Proof Seal</span>{' '}
            — required in every deployment: evaluation and commercial alike.
          </p>
          <a
            href="https://github.com/sebklaey/EDNA/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-mono text-[11px] uppercase tracking-[0.15em] text-azure transition-colors hover:text-[#1D4ED8]"
          >
            Read EPCAL-1.0 →
          </a>
        </div>
      </div>
    </section>
  )
}

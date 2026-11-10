import { useState } from 'react'
import { useEdna } from '@/hooks/useEdna'
import { classColor } from './Hero'

const SIGNALS: Array<[string, string]> = [
  ['timingDistribution', 'Timing Distribution'],
  ['timingEntropy', 'Timing Entropy'],
  ['autocorrelation', 'Autocorrelation'],
  ['naturalDrift', 'Natural Drift'],
  ['pathCurvature', 'Path Curvature'],
  ['speedVariation', 'Speed Variation'],
  ['scrollBehavior', 'Scroll Behavior'],
  ['deviceMotion', 'Device Motion'],
  ['contactArea', 'Contact Area'],
  ['clickDuration', 'Click Duration'],
  ['readingPauses', 'Reading Pauses'],
  ['interactionMap', 'Interaction Map'],
  ['motionCharacter', 'Motion Character'],
  ['corrections', 'Corrections'],
  ['typingBursts', 'Typing Bursts'],
  ['eventRate', 'Event Rate'],
]

const CLASS_LABEL: Record<string, string> = {
  gathering_data: 'GATHERING DATA',
  bot: 'BOT',
  likely_bot: 'LIKELY BOT',
  uncertain: 'UNCERTAIN',
  likely_human: 'LIKELY HUMAN',
  human_verified: 'HUMAN VERIFIED',
}

function barColor(v: number): string {
  if (v >= 0.6) return 'bg-aqua'
  if (v >= 0.3) return 'bg-azure'
  return 'bg-ember'
}

export default function LiveConsole() {
  const proof = useEdna(400)
  const signals = proof?.signals ?? {}
  const [probe, setProbe] = useState('')

  const classification = proof?.classification ?? 'gathering_data'

  return (
    <section id="demo" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Live Engine Console</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          This page is analyzing you right now.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          Every value below is computed in your browser by the real EDNA-1 engine running on
          this page. Turn off your network — it keeps working. Nothing is recorded, stored or
          transmitted.
        </p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1.15fr_1fr]">
          {/* Signal matrix */}
          <div className="rounded-lg border border-border bg-card p-5 md:p-6">
            <div className="mb-5 flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Signal Matrix · 16 channels
              </span>
              <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                {proof?.signalCount ?? 0}/16 active
              </span>
            </div>
            <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {SIGNALS.map(([key, label]) => {
                const v = signals[key]
                const active = typeof v === 'number'
                return (
                  <div key={key}>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                        {label}
                      </span>
                      <span
                        className={`font-mono text-[10px] tabular-nums ${
                          active ? 'text-onyx' : 'text-muted-foreground/50'
                        }`}
                      >
                        {active ? `${Math.round(v * 100)}%` : '··'}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-secondary">
                      <div
                        className={`signal-fill h-full rounded-full ${active ? barColor(v) : 'bg-transparent'}`}
                        style={{ width: active ? `${Math.round(v * 100)}%` : '0%' }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Status panel */}
          <div className="flex flex-col gap-6">
            <div className="rounded-lg border border-border bg-card p-5 md:p-6">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Engine Status
              </span>
              <div className={`mt-3 font-display text-2xl font-bold ${classColor(classification)}`}>
                {CLASS_LABEL[classification] ?? classification}
              </div>
              <dl className="mt-5 space-y-2.5 font-mono text-[11px]">
                {[
                  ['confidence', `${Math.round((proof?.confidence ?? 0) * 1000) / 10}%`],
                  ['events_recorded', String(proof?.eventCount ?? 0)],
                  ['session_elapsed', `${(proof?.elapsed ?? 0).toFixed(1)}s`],
                  ['device_motion', proof?.hasGyro ? 'detected' : 'not present'],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between border-b border-border/60 pb-2">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="tabular-nums text-onyx">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-lg border border-azure/25 bg-card p-5 md:p-6">
              <label
                htmlFor="edna-probe"
                className="font-mono text-[10px] uppercase tracking-[0.2em] text-azure"
              >
                Typing Probe
              </label>
              <input
                id="edna-probe"
                type="text"
                value={probe}
                onChange={(e) => setProbe(e.target.value)}
                placeholder="Type here — make a typo, correct it…"
                autoComplete="off"
                className="mt-3 w-full rounded-md border border-input bg-white px-4 py-3 font-mono text-sm text-onyx placeholder:text-muted-foreground/60 focus:border-azure/60 focus:outline-none"
              />
              <p className="mt-3 font-mono text-[10px] leading-relaxed text-muted-foreground">
                Keystroke timing, corrections and typing bursts feed the engine live. The text
                itself is never read or sent anywhere.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

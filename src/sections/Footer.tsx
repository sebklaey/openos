import { useEffect, useRef } from 'react'
import { getEdna } from '@/hooks/useEdna'
import { Logo } from './Nav'
import { openCookieSettings } from '@/components/CookieConsent'

const LINKS = [
  { href: 'https://github.com/sebklaey/EDNA', label: 'GitHub' },
  { href: 'https://github.com/sebklaey/EDNA/blob/main/LICENSE', label: 'EPCAL-1.0 License' },
  { href: 'https://sebklaey.app', label: 'SEBKLAEY Agency' },
]

export default function Footer() {
  const sealRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = sealRef.current
    if (el && el.childElementCount === 0) {
      getEdna().showSeal(el, { size: 48 })
    }
  }, [])

  return (
    <footer className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <div className="flex flex-col gap-10 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-3">
              <Logo />
              <span className="font-display text-lg font-bold tracking-tight text-onyx">EDNA</span>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              EDNA-1 · Behavioral Biometric Human Sensoric Engine for AI. Sixteen channels of
              human behavior, made AI-readable — 100% on-device, no raw data ever leaves the
              user&apos;s device.
            </p>
            {/* Required attribution seal (EPCAL-1.0) — rendered by the live engine */}
            <div ref={sealRef} className="mt-6" />
          </div>

          <div className="flex flex-col gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Links
            </span>
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[12px] text-onyx/80 transition-colors hover:text-azure"
              >
                {l.label} →
              </a>
            ))}
            <button type="button" onClick={openCookieSettings} className="text-left font-mono text-[12px] text-onyx/80 transition-colors hover:text-azure">
              Cookie settings →
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              Machine-readable
            </span>
            {[
              { href: './llms.txt', label: 'llms.txt' },
              { href: './edna-manifest.json', label: 'edna-manifest.json' },
              { href: './edna-test-vectors.json', label: 'edna-test-vectors.json' },
              { href: './verify/', label: 'Self-test console' },
            ].map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="font-mono text-[12px] text-onyx/80 transition-colors hover:text-azure"
              >
                {l.label} →
              </a>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-border pt-6 md:flex-row md:items-center md:justify-between">
          <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
            © 2026 Sebastian Kläy (@sebklaey) · All Rights Reserved · EPCAL-1.0
          </p>
          <p className="font-mono text-[10px] leading-relaxed text-muted-foreground">
            Main live production v1.4.1-main.1 — official site openos.space
          </p>
        </div>
      </div>
    </footer>
  )
}

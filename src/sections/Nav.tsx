import { useEffect, useState } from 'react'
import { useEdna } from '@/hooks/useEdna'

const LINKS = [
  { href: './', label: 'Product App' },
  { href: '#demo', label: 'Live Console' },
  { href: '#audience', label: 'Why EDNA' },
  { href: '#privacy', label: 'Privacy' },
  { href: '#integrate', label: 'Integrate' },
  { href: '#verify', label: 'Verify' },
  { href: '#licensing', label: 'Licensing' },
]

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="ednaTile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E8EEF8" />
        </linearGradient>
        <linearGradient id="ednaRing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="11" fill="url(#ednaTile)" stroke="#C9D5E8" />
      <circle cx="24" cy="24" r="14.5" fill="none" stroke="url(#ednaRing)" strokeWidth="2.4" />
      <text
        x="24"
        y="24"
        textAnchor="middle"
        dominantBaseline="central"
        fill="#2563EB"
        fontSize="17"
        fontWeight="700"
        fontFamily="'Space Grotesk', sans-serif"
      >
        E
      </text>
    </svg>
  )
}

export default function Nav() {
  const proof = useEdna(1000)
  const pct = Math.round((proof?.confidence ?? 0) * 100)
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const chipColor = pct >= 99 ? 'text-aqua' : pct >= 50 ? 'text-onyx' : 'text-azure'

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 border-b transition-colors duration-200 ${
        scrolled || open ? 'border-border bg-white/85 backdrop-blur-md' : 'border-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <a href="#top" className="flex items-center gap-3" aria-label="EDNA home">
          <Logo />
          <span className="font-display text-lg font-bold tracking-tight text-onyx">EDNA</span>
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground sm:inline">
            Human Sensoric Engine
          </span>
        </a>

        <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-mono text-[11px] uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:text-azure"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span
            className={`hidden items-center gap-2 font-mono text-[11px] tabular-nums md:inline-flex ${chipColor}`}
            title="Live Human Confidence Score — computed locally on your device"
          >
            <span className={`inline-block h-1.5 w-1.5 rounded-full ${pct >= 99 ? 'bg-aqua' : 'bg-azure'}`} />
            HUMAN {pct}%
          </span>
          <a
            href="mailto:sebklay@me.com"
            className="hidden rounded-md bg-azure px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#1D4ED8] sm:inline-block"
          >
            Contact
          </a>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="flex h-10 w-10 items-center justify-center rounded-md border border-border text-onyx lg:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6">
              {open ? <path d="M3 3l12 12M15 3L3 15" /> : <path d="M2 5h14M2 9h14M2 13h14" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav className="border-t border-border bg-white/95 px-5 py-4 backdrop-blur-md lg:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-3 font-mono text-xs uppercase tracking-[0.15em] text-muted-foreground transition-colors hover:bg-secondary hover:text-azure"
              >
                {l.label}
              </a>
            ))}
            <a
              href="https://github.com/sebklaey/EDNA"
              onClick={() => setOpen(false)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 rounded-md bg-azure px-3 py-3 text-center font-mono text-xs font-bold uppercase tracking-[0.12em] text-white"
            >
              Get the Engine
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}

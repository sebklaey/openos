import type { ReactNode } from 'react'

// OpenOS SDK shell: one shared look for Genesis, Login, Account and Device pairing.
export const OpenOSMark = ({ className = 'h-10 w-10' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs><linearGradient id="oosg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#818cf8" /><stop offset="1" stopColor="#22d3ee" /></linearGradient></defs>
    <rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#oosg)" strokeWidth="2" />
    <path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#oosg)" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="24" r="2.4" fill="url(#oosg)" />
  </svg>
)

export function OpenOSPage({ children }: { children: ReactNode }) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07090f] p-6 text-slate-200">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[700px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[140px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-[400px] w-[500px] rounded-full bg-cyan-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(148,163,184,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.05)_1px,transparent_1px)] bg-[size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="relative w-full max-w-[440px]">{children}</div>
    </main>
  )
}

export function OpenOSCard({ subtitle, children }: { subtitle: string; children: ReactNode }) {
  return (
    <div className="rounded-[28px] bg-gradient-to-b from-indigo-400/40 via-slate-400/10 to-cyan-400/30 p-px shadow-[0_30px_80px_-20px_rgba(79,70,229,0.35)]">
      <div className="rounded-[27px] bg-[#0b0e17]/90 p-8 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <OpenOSMark />
          <div>
            <p className="text-[15px] font-semibold tracking-tight text-white">OpenOS</p>
            <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-500">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

export const openosPrimaryBtn = 'block w-full rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 px-4 py-3.5 text-center text-sm font-semibold text-white shadow-lg shadow-indigo-900/40 transition hover:brightness-110'
export const openosGhostBtn = 'block w-full rounded-2xl border border-slate-700 px-4 py-3.5 text-center text-sm font-medium text-slate-300 transition hover:border-slate-500'

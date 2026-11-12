const OpenOSMark = ({ className = 'h-5 w-5' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="osgHome" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#818cf8" />
        <stop offset="1" stopColor="#22d3ee" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="46" height="46" rx="14" fill="none" stroke="url(#osgHome)" strokeWidth="2" />
    <path d="M24 11a13 13 0 0 1 13 13" fill="none" stroke="url(#osgHome)" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M24 17a7 7 0 0 1 7 7c0 3-1 5-2.4 6.8" fill="none" stroke="#22d3ee" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M17 24a7 7 0 0 0 4.6 6.6M24 31a7 7 0 0 1-1.4-.2" fill="none" stroke="#818cf8" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="24" cy="24" r="2.4" fill="url(#osgHome)" />
  </svg>
)

const SDK_SNIPPET = `import { renderButton, login } from '@openos/login'

// The official button — dark or light, en or de
renderButton('#login', { clientId: 'ocl_…', theme: 'dark', lang: 'en' })

// …or drive the flow yourself
const { idToken, user } = await login({
  clientId: 'ocl_…',
  redirectUri: 'https://yourapp.com/callback',
})

// idToken is an ES256 JWT, verifiable via public JWKS —
// no shared secrets, no passwords, nothing to phish.
console.log(user.sub)   // stable EDNA-ID subject`

const STEPS = [
  {
    n: '01',
    title: 'One button in your app',
    text: 'Drop in the official “Login with OpenOS” button — like Sign in with Google, except every login is backed by an EDNA ID.',
  },
  {
    n: '02',
    title: 'The user logs in — handle + motion',
    text: 'On the OpenOS consent screen the user types their EDNA ID handle and simply moves the mouse. Three consecutive 100% Chladni-pattern matches against their own vault — that is the login.',
  },
  {
    n: '03',
    title: 'You receive a verified identity',
    text: 'Your backend exchanges the one-time code for an ES256 id_token — verifiable against the public JWKS endpoint.',
  },
]

export default function LoginWithOpenOS() {
  return (
    <section id="login" className="border-t border-border">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-azure">Identity · Login with OpenOS</p>
        <h2 className="mt-4 max-w-2xl font-display text-3xl font-bold tracking-tight text-onyx md:text-4xl">
          One button. No password. Proof of human.
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          OpenOS is now an identity provider: any product can offer passwordless sign-in where every session
          is anchored to an <strong className="text-onyx">EDNA ID</strong> — human continuity proven on the
          user's own device. OAuth 2.0 authorization-code flow, ES256 id_tokens, public JWKS verification.
        </p>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {/* Flow + demo */}
          <div className="flex flex-col rounded-lg border border-border bg-card p-7 shadow-sm md:p-8">
            <ol className="flex flex-col gap-6">
              {STEPS.map((s) => (
                <li key={s.n} className="flex gap-4">
                  <span className="font-mono text-xs font-bold text-azure">{s.n}</span>
                  <div>
                    <p className="font-display text-base font-bold text-onyx">{s.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-border pt-6">
              <a
                href="/developers/login"
                className="inline-flex items-center gap-2.5 rounded-2xl bg-[#0b0e17] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-px"
              >
                <OpenOSMark /> Login with OpenOS — live
              </a>
              <a
                href="https://github.com/sebklaey/openos/tree/main/sdk/openos-login"
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-[11px] uppercase tracking-[0.15em] text-azure hover:underline"
              >
                SDK on GitHub →
              </a>
            </div>
          </div>

          {/* Code */}
          <div className="overflow-hidden rounded-lg border border-border bg-ink">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">ts · @openos/login</span>
              <span className="rounded-full border border-aqua/40 bg-aqua/5 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-aqua">
                Live on openos.space
              </span>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-[#DCE4F2]">
              <code>{SDK_SNIPPET}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  )
}

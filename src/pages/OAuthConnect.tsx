import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { accountStatus, oauthComplete, type AccountStatus } from '@/lib/ednaApi'

/**
 * OAuth connection approval for AI clients (ChatGPT & co.).
 *
 * The edge function's /oauth/authorize redirects here with ?request_id=…
 * after validating the client. If the user is signed in on openos.space
 * (account key in localStorage), the connection is one click — no re-login.
 * The app's live MCP session id is passed along, so the connected AI
 * starts directly in this session (proof / identity / context continuity).
 */
export default function OAuthConnect() {
  const [params] = useSearchParams()
  const requestId = params.get('request_id') || ''

  const [storedKey, setStoredKey] = useState(() => localStorage.getItem('ednaAccountKey') || '')
  const [keyInput, setKeyInput] = useState('')
  const [status, setStatus] = useState<AccountStatus | null>(null)
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!requestId) { setError('This connection link is invalid. Start the connection again from your AI app.'); return }
    if (!/^edna2_[0-9a-f]{32}$/.test(storedKey)) { setChecked(true); return }
    accountStatus(storedKey)
      .then(setStatus)
      .catch(() => { setStoredKey(''); localStorage.removeItem('ednaAccountKey') })
      .finally(() => setChecked(true))
  }, [requestId, storedKey])

  const connect = async (key: string, approve: boolean) => {
    setBusy(true); setError('')
    try {
      const session = localStorage.getItem('ednaSessionId') || null
      const out = await oauthComplete(requestId, approve ? key : null, approve ? session : null, approve)
      window.location.href = out.redirect_to
    } catch (e: any) {
      setError(e?.message || 'Connection failed. Try again.')
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">OpenOS · EDNA MCP</p>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        {!error && !checked && <p className="mt-3 text-sm text-slate-500">Loading your account…</p>}
        {!error && checked && !status && (
          <>
            <h1 className="mt-2 text-xl font-semibold text-slate-900">Sign in to connect your AI app</h1>
            <p className="mt-2 text-sm text-slate-600">Your AI app wants to use the EDNA tools with your OpenOS account. Sign in with the account key from your OpenOS account — you stay signed in on this device afterwards.</p>
            <label className="mt-4 block text-xs font-medium text-slate-600" htmlFor="ak">EDNA account key</label>
            <input id="ak" type="password" value={keyInput} onChange={(e) => setKeyInput(e.target.value)} placeholder="edna2_…"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
            <button disabled={busy || !/^edna2_[0-9a-f]{32}$/.test(keyInput.trim())}
              onClick={() => connect(keyInput.trim(), true)}
              className="mt-3 w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
              {busy ? 'Connecting…' : 'Sign in & connect'}
            </button>
          </>
        )}
        {!error && checked && status && (
          <>
            <h1 className="mt-2 text-xl font-semibold text-slate-900">Connect your AI app to OpenOS</h1>
            <p className="mt-2 text-sm text-slate-600">
              You are signed in as <span className="font-semibold">{status.handle || 'EDNA account'}</span>
              <span className="text-slate-400"> · {status.balance} credits</span>.
            </p>
            <p className="mt-2 text-sm text-slate-600">
              The AI app gets access to the EDNA tools <span className="font-medium">as your account</span>. Every tool call is billed
              to your credits (or covered by your license), and the AI continues directly in your current OpenOS session —
              no second sign-in.
            </p>
            <div className="mt-6 flex gap-3">
              <button disabled={busy} onClick={() => connect(storedKey, true)}
                className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                {busy ? 'Connecting…' : 'Connect'}
              </button>
              <button disabled={busy} onClick={() => connect(storedKey, false)}
                className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40">
                Cancel
              </button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

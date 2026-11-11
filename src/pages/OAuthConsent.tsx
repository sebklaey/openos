import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { supabase } from '@/integrations/supabase/client'

type OAuthApi = {
  getAuthorizationDetails(id: string): Promise<{ data: any; error: any }>
  approveAuthorization(id: string): Promise<{ data: any; error: any }>
  denyAuthorization(id: string): Promise<{ data: any; error: any }>
}
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth

export default function OAuthConsent() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const id = params.get('authorization_id')
  const [details, setDetails] = useState<any>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!id) { setError('This connection link is invalid or expired. Start the connection again from your AI app.'); return }
    ;(async () => {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        const next = `/.lovable/oauth/consent?authorization_id=${encodeURIComponent(id)}`
        navigate(`/app?next=${encodeURIComponent(next)}#edna-login`, { replace: true })
        return
      }
      const { data, error } = await oauth().getAuthorizationDetails(id)
      if (error) { setError('This connection request expired or is no longer valid. Start it again from your AI app.'); return }
      const redirect = data?.redirect_url ?? data?.redirect_to
      if (redirect && !data?.client) { window.location.href = redirect; return }
      setDetails(data)
    })().catch(() => setError('Connection service temporarily unavailable. Try again.'))
  }, [id, navigate])

  const decide = async (approve: boolean) => {
    if (!id) return
    setBusy(true)
    const { data, error } = approve ? await oauth().approveAuthorization(id) : await oauth().denyAuthorization(id)
    if (error) { setBusy(false); setError(approve ? 'Approval failed. Try again.' : 'Cancelling failed. Try again.'); return }
    window.location.href = data?.redirect_url ?? data?.redirect_to
  }

  const client = details?.client?.name || details?.client?.client_name || 'An AI app'
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {error ? <p className="text-sm text-red-600">{error}</p> : !details ? <p className="text-sm text-slate-500">Loading connection request…</p> : (
          <>
            <h1 className="text-xl font-semibold text-slate-900">Connect {client} to OpenOS</h1>
            <p className="mt-2 text-sm text-slate-600">This lets {client} use the EDNA tools as your EDNA ID account. Each tool call is billed to your account's credits or annual license.</p>
            {details?.client?.redirect_uri || details?.redirect_uri ? <p className="mt-3 break-all font-mono text-xs text-slate-500">{details?.client?.redirect_uri || details?.redirect_uri}</p> : null}
            {details?.scope ? <p className="mt-3 text-xs text-slate-500">Requested: {String(details.scope)}</p> : null}
            <p className="mt-3 text-xs text-slate-500">This does not bypass OpenOS permissions or billing rules.</p>
            <div className="mt-6 flex gap-3">
              <button disabled={busy} onClick={() => decide(true)} className="flex-1 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">Approve</button>
              <button disabled={busy} onClick={() => decide(false)} className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40">Cancel connection</button>
            </div>
          </>
        )}
      </div>
    </main>
  )
}

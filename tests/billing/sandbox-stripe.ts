// Loaded ONLY by the isolated Deno import map; production code stays live-only.
const source = await Deno.readTextFile(new URL('../../supabase/functions/_shared/stripe.ts', import.meta.url))
const shared = await import(`data:application/typescript;base64,${btoa(source)}`)
export function createStripeClient() {
  const stripe = shared.createStripeClient('sandbox')
  const fixtures = Deno.env.get('OPENOS_TEST_SUBSCRIPTIONS')
  if (fixtures) {
    const original = stripe.subscriptions.retrieve.bind(stripe.subscriptions)
    const samples = JSON.parse(fixtures)
    stripe.subscriptions.retrieve = (id: string, ...args: any[]) => samples[id] ? Promise.resolve(samples[id]) : original(id, ...args)
  }
  return stripe
}
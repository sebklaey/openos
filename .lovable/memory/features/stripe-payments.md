---
name: Stripe API Subscriptions
description: Stripe payments for API subscription tiers — 5 plans from $99 to $79,999/mo, embedded checkout, webhook handler
type: feature
---
## Pricing Tiers
1. Starter API — $99/mo — Up to 10,000 calls
2. Business API — $799/mo — Up to 100,000 calls
3. Enterprise Growth — $3,999/mo — Up to 1,000,000 calls
4. Enterprise Scale — $15,999/mo — Up to 10,000,000 calls
5. Enterprise Unlimited — $79,999/mo — Unlimited calls

## Architecture
- `supabase/functions/_shared/stripe.ts` — Gateway client + webhook verification
- `supabase/functions/create-checkout/index.ts` — Embedded checkout sessions
- `supabase/functions/get-stripe-price/index.ts` — Price ID resolver
- `supabase/functions/payments-webhook/index.ts` — Handles both Stripe + Paddle webhooks
- `src/lib/stripe.ts` — Client-side Stripe.js utility
- `src/components/StripeEmbeddedCheckout.tsx` — Embedded checkout component

## DB
- Uses existing `subscriptions` table (paddle_subscription_id column reused for Stripe sub IDs)

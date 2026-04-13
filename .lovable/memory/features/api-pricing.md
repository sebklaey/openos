---
name: API Pricing
description: Single pay-as-you-grow plan — Free up to 1,000 calls, $99/10K, $799/100K, $3999/1M, $15999/10M, $79999/unlimited
type: feature
---
One Plan. Scales With You. No tiers, no tricks. 1,000 free verifications/month.

- 0–1,000 calls/mo: Free
- Up to 10,000: $99/mo (Starter API)
- Up to 100,000: $799/mo (Business API)
- Up to 1,000,000: $3,999/mo (Enterprise Growth)
- Up to 10,000,000: $15,999/mo (Enterprise Scale)
- Unlimited: $79,999/mo (Enterprise Unlimited, dedicated cluster)

All features included at every tier: EDNA SDK, Verify-Chain API, Human Proof Seal, On-Chain Anchoring, Analytics Dashboard, Sandbox, Unlimited Domains, REST API, Webhooks (coming).

Auth: Email-based signup/login via Supabase Auth (auto-confirm enabled). Developer accounts stored in `developers` table with 100 free credits on signup.

Billing: Paddle integration. Subscribe buttons in Dashboard. API usage enforced server-side in verify-identity edge function (HTTP 402 when limit exceeded). Each API response includes `usage: { used, limit, remaining }`.

Customer Portal: `customer-portal` edge function creates Paddle portal session for subscription management (cancel, payment method, invoices).

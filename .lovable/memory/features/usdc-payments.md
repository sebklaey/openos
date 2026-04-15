---
name: USDC Payments on Base
description: API subscriptions paid in USDC on Base chain — treasury 0x26F8…4481, on-chain verification, replaces Stripe
type: feature
---
## Payment Flow
1. User selects tier on /enterprise
2. MetaMask sends USDC to treasury 0x26F8A80f3292ea2E693cBBE20610c8fe33cB4481
3. Edge function `verify-usdc-payment` checks on-chain receipt
4. Verifies USDC transfer log to treasury with correct amount
5. Credits user subscription in `subscriptions` table for 30 days

## USDC Contract
Base mainnet: 0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913 (6 decimals)

## Tiers (same as before, priced in USDC)
- Free: 0 USDC (1,000 calls/mo)
- Starter: 99 USDC (10,000 calls/mo)
- Business: 799 USDC (100,000 calls/mo)
- Enterprise Growth: 3,999 USDC (1M calls/mo)
- Enterprise Scale: 15,999 USDC (10M calls/mo)
- Enterprise Unlimited: 79,999 USDC (unlimited)

## Files
- `src/lib/usdc-payments.ts` — client-side payment logic
- `supabase/functions/verify-usdc-payment/index.ts` — on-chain verification
- Stripe files kept for backward compat but no longer used in UI

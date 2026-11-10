# OpenOS billing verification — 2026-11-10 UTC

The complete repeatable runner exited **0** after a fresh isolated PostgreSQL setup. Production code, customer records, payment configuration and webhook endpoints were unchanged. No real money was charged.

## Passed

- 9 payment-rule regressions and 3 Stripe signature regressions.
- 13 payment/integrity integration scenarios: settled purchase, duplicate event/session, delayed settlement/failure, forged amount/signature, three annual tiers, licensed MCP usage, fixture renewal, recovery retry, concurrent duplicates, encrypted ledger, distinct concurrent purchases, atomic rollback and quarantine.
- Real **€1 Stripe sandbox card payment** from the actual app Buy button. Stripe reported paid; its genuine completed event was replayed only to the local function. Return to `/app` showed activation and the balance increase from 5300 to 5400.
- Backup and restore: all five tables identical; 102 non-quarantined ledgers and 158 encrypted/signed entries cryptographically verified. The deliberately corrupted test account remained quarantined.

## Measured isolated load

| Scenario | Requests | Concurrency | Outcome |
|---|---:|---:|---|
| Same payment delivered repeatedly | 100 | 10 | Zero HTTP failures; exactly one grant; p95 61 ms |
| Distinct payments to the same account | 50 | 5 | 10 initial conflicts/503s recovered by replay; zero final failures; exact final balance 5300; 845 ms total |
| Independent accounts | 100 | 10 | Zero failures; exactly 10000 credits; p50 17 ms, p95 21 ms, max 22 ms |

The same-account scenario demonstrates contention and required delivery retries, **not** unlimited write throughput. Independent-account measurements are loopback results, not hosted latency or a production scaling guarantee.

## Still unverified

- Automatic Stripe-to-hosted-function event delivery: the sandbox event was manually replayed locally with a test-only signature.
- Real annual renewal timing: renewal integration used subscription fixtures rather than a Stripe test clock.
- Production peak traffic, managed restore time, provider outages and prolonged soak testing: require separate hosted staging and an authorized test budget.
- External outage alert delivery and incident delegation: no recipient/responder has been supplied.
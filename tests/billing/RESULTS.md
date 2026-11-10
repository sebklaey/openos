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

## Additional verified annual/production checks

- `OPENOS_TEST_ANNUAL=1 python3 tests/billing/run.py` exited 0. A genuine Stripe sandbox annual subscription renewed across its yearly boundary: EUR 9900 paid, expiry advanced from 2027-11-10 to 2028-11-10, duplicate event produced exactly one license, credit balance stayed 5400. Its genuine invoice event was replayed only to the isolated ledger, not delivered automatically to production.
- Post-renewal backup/restore verified 102 healthy ledgers and 159 encrypted/signed entries.
- Current hosted database snapshots: up, no restarts or recent exhaustion alerts; memory 50–51%, disk 4%, connections 8–9/60, pool clients 1/200, database 40.1 MB. This indicates current headroom, not tested peak capacity; two additional cumulative rollbacks between snapshots do not establish growing contention.
- Live activation, monitoring and checkout controls remained paused throughout.

## Still unverified

### Peak-load follow-up — 2026-11-10 23:58 UTC

`OPENOS_TEST_PEAK_ONLY=1 python3 tests/billing/run.py` exited 0; all 15 payment/control/signature regressions passed. Live controls were never enabled.

| Isolated scenario | Requests | Concurrency | Initial failures | p95 | Result |
|---|---:|---:|---:|---:|---|
| Independent accounts | 500 | 10 | 0 | 27 ms | Exactly 50000 credits, 500 processed events |
| Independent accounts | 500 | 25 | 0 | 55 ms | Exactly 50000 credits, 500 processed events |
| Independent accounts | 500 | 50 | 0 | 83 ms | Exactly 50000 credits, 500 processed events |
| Independent accounts | 500 | 100 | 0 | 157 ms | Exactly 50000 credits, 500 processed events; 691 requests/s locally |
| Duplicate burst | 200 | 50 | 0 | 57 ms | Exactly one grant, 100 credits |
| Distinct payments to one account | 200 | 50 | 171 | 636 ms | All recovered on sequential redelivery; exactly 20000 credits, 200 processed events |

Same-account contention is a real limitation: 171/200 initial requests failed under this burst. Recovery took 6.255 seconds including the original burst. This confirms safe retry recovery, **not** acceptance of that traffic without retries. No account was quarantined in these scenarios.

A separate bounded read-only production `/status` smoke burst made 60 requests (20 each at concurrency 1/5/10): zero failures, database available, status `paused` throughout. At concurrency 10, p95 was 310 ms and maximum 345 ms. This checks only the public status path, not hosted payment-write capacity. Database snapshots before/after: memory 51% → 52%, connections 8/60 unchanged, rollbacks 61 unchanged, no restarts or exhaustion alerts. All three live controls were explicitly read back as `paused`.

### Remaining limits

- Automatic Stripe-to-hosted-function event delivery: the sandbox event was manually replayed locally with a test-only signature.
- Calendar-time production annual renewal: the genuine annual boundary was tested using Stripe's sandbox clock, not a real charged production subscription.
- Production peak traffic, managed restore time, provider outages and prolonged soak testing: require separate hosted staging and an authorized test budget.
- External alert delivery: a private recipient has now been supplied, but no sender domain is configured and no test email was sent; email-domain setup is required. Incident responder remains unspecified.
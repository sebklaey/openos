# Isolated billing verification

These tests exercise the production Deno payment function and the actual PostgreSQL migrations with an isolated loopback database. The import map replaces only the database transport and redirects the existing shared Stripe client to its sandbox. No production table is written and no live payment is submitted.

## Coverage

- Settled credits and all annual license tiers, including account-scoped result readback.
- Duplicate delivery, delayed settlement, rejected/forged payments and expired signatures.
- Renewal expiry and exclusion of the initial subscription invoice (local subscription fixtures).
- Actual licensed MCP usage, atomic rollback, automatic conflict retries and quarantine.
- Concurrent delivery and independent-account load.
- Actual Stripe sandbox card payment and genuine event replay into the isolated function, followed by the real `/app` confirmation and balance.
- PostgreSQL backup/restore and encrypted ledger/signature verification.

## Run

Prerequisites: Python with Playwright, Deno, Bun, PostgreSQL binaries, a local Vite preview on port 8080, and the existing `STRIPE_SANDBOX_API_KEY` / `LOVABLE_API_KEY` credentials. Port 55432 must belong exclusively to this test cluster. All transient data and generated keys stay below `/tmp`.

Run `python3 tests/billing/run.py`. The runner creates a fresh local cluster, starts the isolated function, runs regression/load/browser checks and backup/restore verification, then stops the local processes. Credentials are never printed or included in screenshots.

Set `OPENOS_TEST_ANNUAL=1` when running the runner to include a genuine Stripe sandbox test-clock annual renewal. This creates a sandbox customer/subscription, advances beyond the annual boundary, checks the paid EUR 9900 renewal invoice, replays its genuine event to the isolated ledger twice, and verifies exactly one license with Stripe's expiry. The test clock and attached customer/subscription are deleted and the temporary product archived afterward.

The adapter does not test hosted PostgREST transport, managed cron delivery, Stripe's automatic webhook delivery or actual production capacity. Genuine sandbox events are replayed locally; production webhook endpoints are never modified. The default suite uses renewal fixtures; the optional annual suite uses an actual Stripe test clock, not elapsed real-world calendar time. Do not interpret loopback latency as a hosted-service SLA.

## Peak-load check

Run `OPENOS_TEST_PEAK_ONLY=1 python3 tests/billing/run.py` for isolated bursts: 500 independent accounts per step at concurrency 10/25/50/100, 200 duplicates at concurrency 50, and 200 distinct payments to one account at concurrency 50 followed by bounded sequential redelivery. This mode skips external checkout and annual-renewal calls, verifies exact balances and processed-event counts, and writes measurements to `/tmp/browser/billing/peak-results.json`. Test credentials are still required by the existing function startup. Initial contention failures are reported separately from final recovery; do not interpret successful redelivery as zero initial failures.
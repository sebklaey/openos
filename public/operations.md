# OpenOS — operation, support and security

## Customers: payment and activation

1. Create a production account at `/app` and save its account key securely. OpenOS stores only a verifier, not your raw key. Losing the key means losing access; there is no automatic recovery.
2. Buy credits or an annual license. Payment takes place on Stripe's hosted checkout, not inside OpenOS.
3. Return to `/app`. The page checks confirmation automatically. A return URL is not proof of payment: only a verified Stripe event activates access.
4. If confirmation is pending, do not pay a second time. Stripe automatically retries failed webhook delivery. Login / refresh reads the latest balance and license.
5. If payment failed, retry payment through Stripe. Unsettled payments do not grant access. A failed renewal does not erase an already-paid term; access expires when that term ends.

The service indicator distinguishes operational, degraded, unavailable and stale monitoring. A stale indicator does not mean the service is healthy.

## Self-service diagnostics

`POST /account/support` on the MCP endpoint returns only the authenticated account's last ten payment references and safe error codes. Authenticate with `Authorization: Bearer <your account key>` or `X-EDNA-Key`; never put keys in URLs, screenshots, tickets or logs.

- `payment_failed`: Stripe could not settle payment; retry with Stripe.
- `activation_retry` / `concurrency_conflict`: confirmation is retained and retried; do not purchase again.
- `account_quarantined` / `ledger_integrity_failed`: access is paused to protect the ledger. Do not reset the account or change encryption keys.
- HTTP 503: temporarily unavailable; retry later. A request reference helps correlate a failure without revealing personal data.

There is no staffed support service or external alert recipient configured by this implementation. Do not interpret a priority-support or SLA product label as an operational guarantee.

## Technical architecture

- `edna-mcp` owns account authentication, checkout, payment ingestion and license activation.
- Stripe calls use the shared gateway client pinned to SDK 22.0.2 / API 2026-03-25.dahlia. No direct secret-key SDK client is used.
- Production checkout attaches account and tier metadata to the checkout and subscription. Annual renewals use `invoice.paid` and the verified Stripe period end.
- Minimal payment facts are stored in a protected inbox before activation. Full Stripe payloads, card details and account keys are not persisted there.
- Credits / licenses and the processed-event marker commit in one database transaction. A revision-based compare-and-swap retries contention at most four times; unresolved contention returns failure so Stripe retries.
- Checkout-session identifiers in the ledger prevent a completed and async-settled event from granting twice. Invoice identifiers deduplicate renewal grants.
- Account encryption and ledger signatures must be configured. Integrity failures quarantine accounts rather than silently replacing their ledger.
- MCP session storage must remain account-scoped; clients sharing a session label must authenticate as the same account.

## Monitoring and bounded recovery

`GET /status` and `GET /healthz` probe database access and report the most recent billing check. `POST /operations/run` requires the managed scheduler credential; it retries up to 50 pending/failed events and reconciles the latest 100 Stripe events from the previous 24 hours. It reports degradation while work remains or Stripe is unavailable.

The managed `openos-hourly-billing-monitor` invokes this callback hourly, 24 times daily, independently of the owner's browser. This adds recurring Cloud usage and a maximum routine detection delay of approximately one hour. Stripe's faster event-driven retries remain the primary activation mechanism. External alerts are not configured; a total hosting outage cannot be detected by a monitor running on the same hosting service.

The 100-event backstop is deliberately bounded and not a complete high-volume reconciliation scan. A future high-volume deployment needs cursor-based pagination, queue workers, load testing, provider quota review and a durable reconciliation cursor. No unlimited-scale guarantee is made.

## Security incident process

1. **Detect and contain:** invalid webhook signatures are rejected; ledger corruption automatically quarantines the affected account. The operator can pause new checkouts by setting the protected `edna_operations` row `payments_control` to status `paused`. This never disables signature checks or releases customer data.
2. **Preserve evidence:** retain payment references, safe error codes, timestamps and request references. Do not copy raw keys, biometrics or card data into reports. Preserve a protected database snapshot before repairs.
3. **Delegate escalation:** designate a trusted incident responder and external alert destination before unattended production. They need access to hosting and Stripe, not customers' raw account keys. No responder or destination has been invented.
4. **Investigate:** identify affected accounts/events and validate ledger linkage, encrypted payloads, signatures and Stripe payment facts. Do not reopen a quarantined account automatically merely because an error disappeared.
5. **Recover:** apply a reviewed fix; replay retained failed events; check exact balance and license expiry. Reopen only independently verified accounts and resume checkout after validation.
6. **Rotate carefully:** signing-key compromise requires a documented key-version transition. Never replace `EDNA_LEDGER_MASTER` blindly: old encrypted ledgers would become unreadable. Managed Stripe webhook secrets use the managed rotation flow; the custom MCP endpoint has its own signing secret.
7. **Notify:** the designated responder evaluates applicable customer/regulator notification deadlines. Software cannot make legal or forensic decisions without an accountable person.
8. **Review:** record root cause, affected interval, recovery evidence, preventive tests and access review.

## Readiness and limitations

Unattended routine billing is event-driven; availability still depends on hosting, Stripe, budgets and valid credentials. External outage alerts, a delegated responder, backup/restore drills, full purchase/renewal tests and realistic load tests remain required before claiming autonomous production at scale. The owner may remain offline when responsibility for unavoidable provider, security and legal interventions is delegated—not eliminated.
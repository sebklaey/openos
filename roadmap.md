# EDNA MCP rollout
- [x] Locate incoming GitHub files; manual Git-Sync pull is unavailable.
- [x] Apply MCP schema with server-only grants; preserve supplied SQL.
- [x] Correct approved MCP type and webhook verification errors; deploy and test (health and initialize HTTP 200; unsigned webhook rejected; three signature tests pass).
- [x] Store ledger master, private signing JWK, and Stripe webhook secret through secure user input.
- [x] Switch old Stripe webhook destination; preserve other endpoints.

# Sensor Bridge menu
- [x] Replace obsolete GitHub paths in Sensor Bridge and shared demo navigation; verify all four destinations in-browser.

# Autonomous operation
- [x] Enable explicitly authorized live checkout and payment/license activation (2026-11-11); database controls read back enabled/enabled/paused. Actual /app Buy button opened Stripe's €1 payment form without submitting payment; 12 regression tests passed. Hourly monitoring remains paused; no settled production purchase was tested.
- [x] Run increased isolated peak-load steps (2400 requests, up to 100 concurrent) and a bounded hosted public-status burst (60 reads, up to 10 concurrent); exact grants/recovery verified, all live controls paused. Same-account burst required 171 redeliveries; full hosted payment peak capacity remains blocked below.
- [x] Inspect current production resource capacity and verify genuine Stripe sandbox annual renewal (EUR 9900 paid, exactly one renewed license, correct expiry); live controls remain paused.
- [x] Pause automatic activation, checkout and hourly monitoring until explicit owner authorization; retain payment events for later processing; live controls paused and schedule inactive verified.
- [x] Durable payment inbox, atomic grants, renewal handling and 12 passing payment/signature tests.
- [x] Hourly authenticated monitor prepared and tested; now deliberately inactive pending owner authorization; customer diagnostics and quarantine controls retained.
- [x] Document support, recovery and incident escalation; verify account creation, live checkout start, cancellation and mobile notices.
- [ ] External test alert delivery and incident delegation — blocked: private recipient supplied, sender domain not configured (setup action shown); incident responder unspecified.
- [x] Complete isolated purchase, all license tiers, fixture renewal, concurrency and recovery tests; genuine Stripe sandbox checkout returns to /app with activated balance; backup/restore verified.
- [ ] Production peak load and automatic Stripe delivery/hosted restore drills — blocked: separate hosted staging environment and authorized infrastructure test budget unavailable; current resource headroom and isolated load results do not establish peak capacity.

# SEO findings
- [x] Address refreshed findings: precise homepage sensing/audience description; remove FAQ structured data absent from visible homepage; verify static and rendered metadata (awaiting publish/rescan).
- [x] Clarify homepage search title and description against actual product claims.
- [x] Give homepage and app unique self-referencing canonical URLs; verify rendered head and record corrections (pending scanner re-verification and publishing).
- [x] Chain page: EDNA ID login as visible process (handle → Log in → interact → auto 3×100%)

# EDNA ID Account Login metadata
- [x] Update homepage/app/Chain search descriptions, structured data and mirrored AI-readable login facts without changing login behavior; browser verified single search/social descriptions and all six AI-data endpoints (HTTP 200, valid JSON). Publication not requested.

# Legacy /EDNA/ redirect
- [x] Old /EDNA/… addresses open the homepage / on openos.space (static redirect pages for /EDNA/ and the four demo pages plus an app-level guard); browser verified /EDNA, /EDNA/, /EDNA/chain/, /EDNA/field-test/, /EDNA/whatever all land on /.
- [x] MCP OAuth consent: fix white screen; login via account key and EDNA ID login

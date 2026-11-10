# EDNA MCP rollout
- [x] Locate incoming GitHub files; manual Git-Sync pull is unavailable.
- [x] Apply MCP schema with server-only grants; preserve supplied SQL.
- [x] Correct approved MCP type and webhook verification errors; deploy and test (health and initialize HTTP 200; unsigned webhook rejected; three signature tests pass).
- [x] Store ledger master, private signing JWK, and Stripe webhook secret through secure user input.
- [x] Switch old Stripe webhook destination; preserve other endpoints.

# Sensor Bridge menu
- [x] Replace obsolete GitHub paths in Sensor Bridge and shared demo navigation; verify all four destinations in-browser.

# Autonomous operation
- [ ] Make payment fulfillment durable, idempotent and renewal-aware; add regression tests.
- [ ] Add automatic service/payment checks, customer diagnostics and safe incident controls.
- [ ] Document operation, support, recovery and security escalation; verify deployed flows.
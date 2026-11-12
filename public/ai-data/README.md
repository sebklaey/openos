# EDNA official AI-readable data

This directory is part of the official EDNA app package. AI crawlers, customers and auditors can fetch these files directly from:

`https://openos.space/ai-data/`

Contents:

- `llms.txt` — primary LLM-readable product facts
- `edna-manifest.json` — machine-readable product manifest
- `edna-test-vectors.json` — deterministic verification vectors
- `test-results.json` — latest published test results
- `ai-verification-log.md` — public AI verification log
- `field-results-summary.json` — field-test aggregate
- `openapi.json` — MCP/account/billing API description
- `index.json` — machine-readable index of this bundle

Official repository: https://github.com/sebklaey/EDNA-verification

## EDNA ID Account Login

The login at https://openos.space/chain/ is described in `llms.txt`, the `identityAccountLogin` manifest field and the OpenAPI `x-edna-id-account-login` extension. Enter a handle, consent and click Log in; live interaction progress leads to automatic local authentication after three consecutive 100% pattern matches. This is separate from billing/MCP account-key authentication and does not prove real-world identity.

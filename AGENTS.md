# Database rules
- Preserve the supplied EDNA schema snapshot byte-identically; the executable schema migration adds service-role grants because account-key access is server-mediated.
- Orders, tokens, session proofs, paired EDNA vectors, recovery attempts, and staking prohibit direct anon/authenticated reads because the user approved restricting public record access.

# Edge function rules
 
- Each Deno function config enables automatic npm dependency resolution and disables lockfile generation so runtime declaration imports typecheck without rewriting function sources or introducing incompatible deployment locks.
- Each function's npm imports are installed into that function's own node_modules (`deno install --entrypoint index.ts` inside the function folder) so the typecheck resolves them; the folder is gitignored, so repo syncs stay clean.
- MCP Stripe signatures are verified by a local tested helper using the full UTF-8 signing secret; missing ledger master keys fail closed to prevent predictable encryption.
- Billing is owned by the account-authenticated MCP endpoint and the shared gateway Stripe client; the older checkout endpoint only delegates to avoid divergent payment rules.
- Payment events use a server-only minimal inbox; account changes and processed markers commit atomically under a revision check to prevent duplicate grants and lost concurrent writes.
- Ledger verification failure quarantines an account, never recreates its ledger; only an independently verified repair may reopen it.
- Operational callbacks require managed cron authentication; public status and account-scoped diagnostics never expose secrets or other customers' records.
- The managed hourly monitor invokes the authenticated MCP operations callback through a dedicated adapter; bounded reconciliation supplements Stripe's event-driven retries.
- Billing integration/load tests run the unchanged payment function against loopback PostgreSQL with test-only import-map transports and Stripe sandbox credentials; never inject synthetic grants or load traffic into production accounts.
- Peak-test mode skips external payment flows and reports first-attempt contention separately from bounded redelivery recovery so local throughput cannot be mistaken for hosted capacity.
- Automation controls require explicit server-only enabled states; paused or missing controls retain webhook events without grants and skip monitoring, while checkout is separately paused to avoid collecting payments without activation.

# Static demo navigation
- Demo menus use root-hosted explicit index.html destinations, not GitHub Pages /EDNA prefixes, so Vite and hosting open real static pages rather than unmatched SPA routes.

# Search metadata
- React Helmet owns a single self-referencing canonical and route-specific metadata for SPA pages; index.html keeps homepage metadata as the static crawler fallback because social crawlers do not execute React.
# MCP OAuth
- AI clients authenticate to edna-mcp with managed OAuth tokens (client_id required) mapped via server-only edna_oauth_links to an EDNA account; sign-in happens through the EDNA handle login on /app, which exchanges the local account key for a session, so billing stays on the EDNA ledger.

# Ads measurement
- Google Ads tag and page-view conversion load only via src/lib/google-ads.ts after the shared consent module grants advertising (basic consent route), so no ad data is sent before an explicit choice.
- Handle login prefers a per-device ECDSA key (IndexedDB, public JWK synced at Genesis) signing the single-use request id plus live human proof; the 3x Chladni-streak remains the fallback for devices without the key.
- The device login key is exportable ONLY through the owner's encrypted identity backup (AES-GCM-256 file, PBKDF2 passphrase, src/lib/identityBackup.ts); day-to-day it never leaves the device unencrypted, and no server or third party (Apple/Google) holds a copy.
- Passkeys accept platform authenticators (Touch ID / Face ID / Android biometrics) and the owner's own hardware security keys (YubiKey & co.) — no authenticatorAttachment restriction, so login works fully self-sovereign without an Apple/Google account.
- Extra devices link offline by an audio FSK handshake (trusted device signs the new device's own login key after a 6-digit code compare + live human check); the server stores endorsed keys in edna_linked_devices, because QR codes can be photographed and copied.
- Each device keeps its own EDNA ID; one-button sound pairing (/device/pair) merges two logged-in accounts only after BOTH devices submitted each other's signed frame (edna_pair_requests), older account stays main via edna_linked_devices.merged_account_id; device list is fetched with a device-key-signed request.

# Database rules
- Preserve the supplied EDNA schema snapshot byte-identically; the executable schema migration adds service-role grants because account-key access is server-mediated.
- Orders, tokens, session proofs, paired EDNA vectors, recovery attempts, and staking prohibit direct anon/authenticated reads because the user approved restricting public record access.

# Edge function rules
 
- Each Deno function config enables automatic npm dependency resolution and disables lockfile generation so runtime declaration imports typecheck without rewriting function sources or introducing incompatible deployment locks.
- MCP Stripe signatures are verified by a local tested helper using the full UTF-8 signing secret; missing ledger master keys fail closed to prevent predictable encryption.

# Static demo navigation
- Demo menus use root-hosted explicit index.html destinations, not GitHub Pages /EDNA prefixes, so Vite and hosting open real static pages rather than unmatched SPA routes.
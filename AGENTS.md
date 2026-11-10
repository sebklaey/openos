# Database rules
- Preserve the supplied EDNA schema snapshot byte-identically; the executable schema migration adds service-role grants because account-key access is server-mediated.
- Orders, tokens, and session proofs prohibit direct anon/authenticated reads because the user approved restricting public record access.
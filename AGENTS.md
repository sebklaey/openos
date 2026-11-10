# Database rules
- Preserve the supplied EDNA schema snapshot byte-identically; the executable schema migration adds service-role grants because account-key access is server-mediated.
- Orders, tokens, session proofs, paired EDNA vectors, recovery attempts, and staking prohibit direct anon/authenticated reads because the user approved restricting public record access.
---
name: EDNA-only Auth Gate
description: All pages locked behind EDNA behavioral recognition — no email/password login. /login is the only public page.
type: feature
---
- Login is purely behavioral via EDNA (System 1 + System 2)
- No email/password authentication needed
- ProtectedRoute component redirects unrecognized users to /login
- /login shows live EDNA scanning progress
- Auto-redirect to / when recognized
- chain.phase === "recognized" is the gate condition

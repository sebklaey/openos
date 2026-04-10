---
name: Web4 Bitcoin Mining — Signature-Based Proof of Activity
description: 21M BTC locked in mining contract, mined via signature activity (5 sigs = 1 block), halving every 210k blocks, auto-mines when user is active
type: feature
---
## Architecture

- `src/lib/web4-bitcoin-mining.ts` — Core module
- Contract: 0xBTC21000000000000000000000000000000002009
- 21,000,000 BTC total supply, locked on deploy
- Block reward: 50 BTC initially, halves every 210,000 blocks (like Bitcoin)
- 5 signatures = 1 block mined (Proof of Signature Activity)
- Auto-deploys on first user visit
- Auto-mines every 3 seconds in Web4Hub wallet tab
- Mining is fully automatic — no buttons needed
- Displayed as hero card in wallet tab with live stats
- Halving schedule ensures supply lasts 120+ years

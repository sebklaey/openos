---
name: Web4 Developer Hub & Token Factory
description: Unified crypto playground at /hub — wallet, token factory (W20/W721/W1155), contract deployer, AMM exchange, .hash domains. All gasless one-click.
type: feature
---
## Architecture

### Web4 Token Standards (src/lib/web4-tokens.ts)
- **W20**: Fungible tokens (ERC-20 equivalent) — mint, burn, transfer, pause
- **W721**: NFTs (ERC-721 equivalent) — collections, items, metadata
- **W1155**: Multi-tokens (ERC-1155 equivalent) — types with quantities

### Web4 Wallet (src/lib/web4-wallet.ts)
- Auto-created on first visit when SYS1+SYS2 start
- Portfolio aggregation: tokens, NFTs, contracts, domains, pool shares
- Tied to developer identity hash

### Web4 Hub UI (src/pages/Web4Hub.tsx)
- Route: `/hub`
- Tabs: Wallet, Token Factory, Contracts, Exchange, Domains
- One-click everything — all signed via system wallet
- Templates: Currency, Stablecoin, Governance, NFT Collection, Certificate, Game Items, Membership

### Token Templates
1. Currency Token (W20) — payments, staking, governance
2. Stablecoin (W20) — fixed-supply, pegged
3. Governance Token (W20) — voting power
4. NFT Collection (W721) — unique assets
5. Certificate/Badge (W721) — soulbound-style
6. Game Items (W1155) — gaming economies
7. Membership Pass (W1155) — multi-tier

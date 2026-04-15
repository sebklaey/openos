---
name: Smart Wallet from EDNA Identity
description: Deterministic Ethereum wallet derived from EDNA identity hash at genesis — Base L2, send/receive/swap/NFTs/DApps
type: feature
---
## Architecture

### Wallet Derivation
- Private key = keccak256(solidityPack("openos-smart-wallet-v1", keccak256(identityHash)))
- Same identity → same wallet address, always
- Created automatically at genesis moment in useBlockchainIdentity

### Files
- `src/lib/smart-wallet.ts` — Wallet derivation, Base RPC, send ETH/tokens, NFT fetch
- `src/pages/Wallet.tsx` — Full wallet UI with 5 tabs: Assets, Send, Swap, NFTs, DApps
- Route: `/wallet` (in hamburger menu)

### Features
- **Assets**: ETH + WETH/USDC/DAI/USDbC balances on Base
- **Send**: Send ETH or ERC-20 tokens to any address
- **Swap**: Links to Uniswap and Aerodrome on Base
- **NFTs**: Gallery view (requires indexer API for real data)
- **DApps**: Quick links to Uniswap, Aave, OpenSea, BaseScan

### Recovery
- Recovery page now accepts optional wallet address
- Server uses wallet address to narrow Chladni flower search

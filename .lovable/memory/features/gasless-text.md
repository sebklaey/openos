---
name: GaslessText EIP-712 Identity System
description: Pure EIP-712 typed data signatures for identity — 0 gas, offline-capable, no on-chain writes
type: feature
---
## Web4 "Proof of Signature" System

System Wallet: 0x0cF79d8aDda415de2d1b39EB7d81261ed85Ac218
Contract (anchor only): 0xc75cbAaCD479E8Fbb9677a4Fe6B2deDd3D39208C

### Principle
- NO on-chain transactions ever — blockchain only as trust anchor for system wallet address
- EIP-712 typed data signatures (domain: Web4 Identity Anchor, chainId: 8453 Base)
- Signatures are pure math, cost 0 gas, work offline
- Certificates stored in localStorage, exportable as portable JSON
- Anyone can verify: recover signer from EIP-712 sig → compare to SYSTEM_SIGNER

### Flow
1. Data hashed locally (keccak256 + SHA-512 CNSA 2.0)
2. EIP-712 typed data signed by system wallet (0 cost)
3. Certificate = { subject, dataHash, signature, timestamp, nonce, domain }
4. Stored locally, verifiable offline by anyone

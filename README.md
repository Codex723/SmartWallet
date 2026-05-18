# 🔐 Soroban Smart Wallet SDK

> Open-source TypeScript + Rust SDK for integrating Soroban smart wallet features into Stellar dApps — passkey auth, social sign-in, and key recovery.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://badge.fury.io/js/%40soroban-wallet%2Fsdk.svg)](https://badge.fury.io/js/%40soroban-wallet%2Fsdk)
[![Stellar](https://img.shields.io/badge/Built%20on-Stellar-blue)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Smart%20Contracts-Soroban-purple)](https://stellar.org/soroban)

---

## ✨ Features

- 🔑 **Passkey Authentication** — WebAuthn-based biometric login tied to Soroban smart contracts
- 🔗 **Social Sign-In** — Google OAuth 2.0 key recovery flow
- 🛡️ **Key Recovery** — Multi-path recovery: social, backup phrase, guardian-based
- 📦 **TypeScript-First** — Fully typed SDK with comprehensive type definitions
- ⚙️ **Soroban Contracts** — Battle-tested Rust contracts for on-chain auth logic
- 🌐 **Framework Agnostic** — Works with React, Vue, Svelte, or vanilla JS

---

## 📦 Installation

```bash
npm install @soroban-wallet/sdk
# or
yarn add @soroban-wallet/sdk
# or
pnpm add @soroban-wallet/sdk
```

---

## 🚀 Quick Start

```typescript
import { SorobanWalletSDK } from '@soroban-wallet/sdk';

const sdk = new SorobanWalletSDK({
  network: 'testnet', // 'mainnet' | 'testnet' | 'futurenet'
  contractId: 'YOUR_DEPLOYED_CONTRACT_ID',
});

// Register with passkey
const wallet = await sdk.auth.registerWithPasskey({
  username: 'alice@example.com',
  displayName: 'Alice',
});

// Sign a transaction
const signedTx = await sdk.auth.signTransaction(transaction, wallet.credential);

// Recover account via Google
const recovered = await sdk.recovery.recoverWithGoogle({
  idToken: googleIdToken,
  walletAddress: 'GXXXXXXX...',
});
```

---

## 📚 Documentation

| Section | Description |
|---------|-------------|
| [Authentication](./docs/auth.md) | Passkey & WebAuthn setup |
| [Key Recovery](./docs/recovery.md) | Social & guardian recovery |
| [Contracts](./docs/contracts.md) | Deploying the Soroban contracts |
| [TypeScript Types](./docs/types.md) | Full type reference |
| [Examples](./examples/) | React demo app |

---

## 🏗️ Architecture

```
soroban-smart-wallet-sdk/
├── packages/
│   └── sdk/                    # TypeScript SDK
│       └── src/
│           ├── auth/           # Passkey + WebAuthn auth
│           ├── recovery/       # Key recovery flows
│           ├── types/          # All TypeScript types
│           └── utils/          # Stellar/Soroban helpers
├── contracts/
│   └── smart_wallet/           # Rust Soroban contract
│       └── src/
│           ├── lib.rs          # Contract entry point
│           ├── auth.rs         # Auth logic
│           └── recovery.rs     # Recovery logic
├── examples/
│   └── react-demo/             # React integration demo
└── docs/                       # Full documentation
```

---

## 🗺️ Roadmap & Open Issues

This project participates in **[Drips Wave](https://drips.network/wave)** — a monthly open-source bounty program. Contributions are rewarded!

### 🟢 Good First Issues
- [ ] Add TypeScript type definitions for wallet auth methods ([#1](https://github.com/your-org/soroban-smart-wallet-sdk/issues/1))
- [ ] Write unit tests for `PasskeyCredential` type guards
- [ ] Add JSDoc comments to all exported SDK functions

### 🟡 Medium Issues
- [ ] Implement passkey login flow using Soroban contract calls ([#2](https://github.com/your-org/soroban-smart-wallet-sdk/issues/2))
- [ ] Add Freighter wallet adapter
- [ ] Build testnet deployment scripts

### 🔴 Hard Issues
- [ ] Build key recovery module with social sign-in (Google OAuth) ([#3](https://github.com/your-org/soroban-smart-wallet-sdk/issues/3))
- [ ] Implement guardian-based social recovery
- [ ] Add zero-knowledge proof support for private key operations

---

## 🤝 Contributing

We welcome contributors of all experience levels! See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

This project is part of the **Stellar Wave Program** on Drips. Fix issues, merge PRs, and earn rewards.

---

## 📄 License

MIT © Soroban Smart Wallet SDK Contributors

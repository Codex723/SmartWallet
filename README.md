# Soroban Smart Wallet SDK

> **EXPERIMENTAL — NOT PRODUCTION, NOT SAFE FOR REAL FUNDS, DO NOT DEPLOY.**
> This is an unfinished learning/prototype codebase. It has not been security
> audited, and security-critical verification is missing:
>
> - The Rust WebAuthn/P-256 (ES256) verification helper is a TODO and
>   currently returns `true` without verifying a signature.
> - Guardian recovery counts listed guardians without verifying their
>   ed25519 signatures, and duplicate entries are not rejected in that count.
> - The Google ID-token helper decodes the payload and checks audience and
>   issuer only; it does not verify the JWT signature or expiry.
> - The SDK contract-verification stub returns success with a placeholder
>   address, and guardian recovery returns a mock transaction hash.
> - SDK transaction signing throws "not yet implemented"; Soroban contract
>   verification, `get_account` decoding, and full social recovery are TODOs.
> - Owner-key derivation and address derivation in the contract are
>   placeholders. The React example has no `package.json`, and the docs and
>   npm package linked below are not verified as published.
>
> Nothing here should be presented as a finished wallet. Real completion
> needs correct cryptographic verification, replay/duplicate protection,
> contract and SDK tests against testnet, and an independent security review.


> Open-source TypeScript + Rust SDK for integrating Soroban smart wallet features into Stellar dApps — passkey auth, social sign-in, and key recovery.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![npm version](https://badge.fury.io/js/%40soroban-wallet%2Fsdk.svg)](https://badge.fury.io/js/%40soroban-wallet%2Fsdk)
[![Stellar](https://img.shields.io/badge/Built%20on-Stellar-blue)](https://stellar.org)
[![Soroban](https://img.shields.io/badge/Smart%20Contracts-Soroban-purple)](https://stellar.org/soroban)

---

## ✨ Intended features (not all implemented — see warning above)

- 🔑 **Passkey Authentication** — WebAuthn-based biometric login tied to Soroban smart contracts
- 🔗 **Social Sign-In** — Google OAuth 2.0 key recovery flow
- 🛡️ **Key Recovery** — Multi-path recovery: social, backup phrase, guardian-based
- 📦 **TypeScript-First** — Fully typed SDK with comprehensive type definitions
- ⚙️ **Soroban Contracts** — Experimental, unaudited Rust contract prototype (verification TODOs above)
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


## 🤝 Contributing

We welcome contributors of all experience levels! See [CONTRIBUTING.md](./CONTRIBUTING.md) for guidelines.

This project is part of the **Stellar Wave Program** on Drips. Fix issues, merge PRs, and earn rewards.

---

## 📄 License

MIT © Soroban Smart Wallet SDK Contributors

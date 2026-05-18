# Contributing to Soroban Smart Wallet SDK

Thank you for your interest in contributing! This project is part of the **[Drips Wave Program](https://drips.network/wave)** — a monthly bounty cycle for open-source Stellar ecosystem projects. Contributions may earn rewards.

---

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18
- Rust + `cargo` (for contract work)
- Soroban CLI: `cargo install --locked soroban-cli`
- A Stellar testnet account (get one at [Stellar Lab](https://laboratory.stellar.org))

### Setup

```bash
# Clone the repo
git clone https://github.com/your-org/soroban-smart-wallet-sdk
cd soroban-smart-wallet-sdk

# Install dependencies
npm install

# Build the SDK
npm run build -w packages/sdk

# Run tests
npm test -w packages/sdk
```

### Contract Setup (optional)

```bash
cd contracts/smart_wallet

# Build the contract
cargo build --target wasm32-unknown-unknown --release

# Run contract tests
cargo test

# Deploy to testnet
soroban contract deploy \
  --wasm target/wasm32-unknown-unknown/release/soroban_smart_wallet.wasm \
  --network testnet \
  --source YOUR_SECRET_KEY
```

---

## 🏷️ Picking an Issue

Issues are labeled by difficulty:

| Label | Time Estimate | Skills Needed |
|-------|---------------|---------------|
| `good first issue` | 2–4 hours | TypeScript |
| `medium` | 1–2 days | TypeScript + Stellar SDK |
| `hard` | 3–5 days | TypeScript + Rust + Soroban |

Browse issues at: [github.com/your-org/soroban-smart-wallet-sdk/issues](https://github.com/your-org/soroban-smart-wallet-sdk/issues)

Comment on an issue to claim it before starting work.

---

## 🔄 Pull Request Process

1. Fork the repo and create a branch: `git checkout -b feat/your-feature`
2. Make your changes with clear, focused commits
3. Ensure tests pass: `npm test`
4. Ensure TypeScript compiles: `npm run typecheck`
5. Open a PR with a clear description referencing the issue (e.g. `Closes #1`)
6. A maintainer will review within 48 hours

---

## 📐 Code Style

- TypeScript: follow the existing ESLint config
- Rust: run `cargo fmt` before committing
- All public functions need JSDoc comments
- New features need tests

---

## 💰 Drips Wave Rewards

This project participates in **Drips Wave**. Merged PRs for labeled issues may be eligible for token rewards distributed at the end of each Wave cycle. See [drips.network/wave](https://drips.network/wave) for details.

---

## 📄 License

By contributing, you agree your contributions are licensed under MIT.

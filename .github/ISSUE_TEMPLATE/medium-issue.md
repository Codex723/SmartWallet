---
name: "🟡 Medium Issue"
about: "Implement passkey login flow using Soroban contract calls"
title: "[Medium] Implement passkey login flow using Soroban contract calls"
labels: ["medium", "soroban", "passkey", "drips-wave"]
assignees: ''
---

## 📋 Description

The passkey login flow in `packages/sdk/src/auth/passkey.ts` has the WebAuthn ceremony implemented but the Soroban contract call in `callVerifyOnChain()` is incomplete. This issue is to wire up the full end-to-end login flow.

## 🎯 Goal

When a user calls `sdk.auth.loginWithPasskey()`, it should:
1. Request a WebAuthn assertion from the device
2. Send the assertion to the Soroban `verify_passkey` contract method
3. Receive and decode the wallet address from the contract response
4. Fetch and return the full `WalletAccount` from on-chain storage

## ✅ Tasks

- [ ] Complete `callVerifyOnChain()` in `packages/sdk/src/auth/passkey.ts`
  - Build the Soroban contract invocation for `verify_passkey`
  - Pass `credential_id`, `authenticator_data`, `client_data_json`, `signature`
  - Handle simulation errors and submit the transaction
- [ ] Complete `fetchAccountFromContract()` to decode the on-chain `WalletConfig`
- [ ] Add error handling for: wrong network, expired challenge, counter replay
- [ ] Write integration tests against Soroban testnet

## 🧪 Definition of Done

- `loginWithPasskey()` returns a valid `PasskeyAuthResult` on testnet
- Counter replay attack is handled (throws `SorobanWalletError`)
- Unit tests pass with mocked Soroban RPC responses

## 💡 Hints

- Use `@stellar/stellar-sdk`'s `SorobanRpc.Server` and `Contract` classes
- The contract's `verify_passkey` method is defined in `contracts/smart_wallet/src/lib.rs`
- Use `StellarSdk.SorobanRpc.assembleTransaction()` to prepare the transaction after simulation
- Test on testnet: `https://soroban-testnet.stellar.org`

## 📚 References

- [Soroban SDK Docs](https://developers.stellar.org/docs/build/smart-contracts/overview)
- [WebAuthn Spec](https://www.w3.org/TR/webauthn-2/)
- Existing passkey registration in `registerWithPasskey()` as reference

## 🏷️ Difficulty

**Medium** — ~1–2 days, requires TypeScript + basic Soroban/Stellar SDK knowledge.

---
*This issue is part of [Drips Wave](https://drips.network/wave) — contributions may be eligible for bounty rewards.*

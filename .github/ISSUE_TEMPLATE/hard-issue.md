---
name: "🔴 Hard Issue"
about: "Build key recovery module with social sign-in (Google OAuth)"
title: "[Hard] Build key recovery module with social sign-in (Google OAuth)"
labels: ["hard", "oauth", "recovery", "soroban", "drips-wave"]
assignees: ''
---

## 📋 Description

The recovery module (`packages/sdk/src/recovery/google.ts`) has the Google OAuth flow scaffolded, but the Soroban contract recovery call needs to be fully wired up, and the on-chain Google sub hash verification needs to be production-ready.

## 🎯 Goal

A user who has previously enabled social recovery can:
1. Sign in with Google (popup or redirect)
2. The SDK hashes their `sub` claim and calls the Soroban `recover_with_social` contract
3. The contract verifies the hash matches, then authorizes the new public key
4. The user can now transact with the recovered wallet

## ✅ Tasks

- [ ] Complete `callSocialRecoveryContract()` in `packages/sdk/src/recovery/google.ts`
  - Handle fee-payer account management (suggest using a relayer pattern)
  - Properly encode `google_sub_hash` as `BytesN<32>` in Soroban XDR
  - Handle contract errors and map to `SorobanWalletError` codes
- [ ] Complete the Rust contract `recover_with_social` in `contracts/smart_wallet/src/lib.rs`
  - Add proper nonce tracking to prevent replay attacks on recovery
  - Emit detailed events for indexers
- [ ] Add `enableSocialRecovery()` method to the SDK (calls `enable_social_recovery` contract fn)
- [ ] Write end-to-end tests on Soroban testnet:
  - Register wallet → enable social recovery → simulate recovery → verify new key authorized
- [ ] Document the full recovery flow in `docs/recovery.md`

## 🔐 Security Considerations

- The `google_sub` claim must be hashed before being stored on-chain (never store raw PII)
- Recovery must be rate-limited or nonce-protected to prevent brute-force
- ID token expiry must be checked before submitting recovery tx
- Consider a time-lock: require 24h delay between initiating and completing recovery

## 🧪 Definition of Done

- Full recovery flow works on Soroban testnet end-to-end
- Security review checklist completed (see `SECURITY.md`)
- Integration tests pass
- `docs/recovery.md` explains the full flow with diagrams

## 💡 Hints

- Google `sub` is a stable unique identifier per user per app — safe to use as recovery anchor
- Use `crypto.subtle.digest('SHA-256', ...)` to hash the sub in the SDK
- The Rust contract uses `BytesN<32>` for the hash — make sure encoding matches
- For the relayer pattern, look at how Trustless Work handles fee-payer accounts

## 📚 References

- [Google OAuth 2.0 Docs](https://developers.google.com/identity/protocols/oauth2)
- [Soroban Auth Docs](https://developers.stellar.org/docs/build/smart-contracts/example-contracts/auth)
- [WebAuthn Social Recovery Patterns](https://webauthn.guide/)

## 🏷️ Difficulty

**Hard** — ~3–5 days, requires TypeScript + Rust + Soroban + OAuth knowledge.

---
*This issue is part of [Drips Wave](https://drips.network/wave) — contributions may be eligible for bounty rewards.*

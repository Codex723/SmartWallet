---
name: "🟢 Good First Issue"
about: "Add TypeScript type definitions for wallet auth methods"
title: "[Good First Issue] Add TypeScript type definitions for wallet auth methods"
labels: ["good first issue", "typescript", "drips-wave"]
assignees: ''
---

## 📋 Description

The SDK needs comprehensive TypeScript type definitions covering all wallet authentication methods. This makes the SDK easier to use with IDE autocomplete and catches errors at compile time.

## 🎯 Goal

Complete the type definitions in `packages/sdk/src/types/index.ts` with any missing types and add JSDoc comments to all exported types.

## ✅ Tasks

- [ ] Review existing types in `packages/sdk/src/types/index.ts`
- [ ] Add JSDoc `@example` comments to `PasskeyRegistrationOptions`, `PasskeyLoginOptions`, `GoogleAuthOptions`
- [ ] Add missing `SeedPhraseRecoveryOptions` type (following the pattern of `GoogleRecoveryOptions`)
- [ ] Export all types from `packages/sdk/src/index.ts`
- [ ] Add a `types.test.ts` file with basic type-guard tests

## 🧪 Definition of Done

- All types have JSDoc comments
- No TypeScript errors (`npm run typecheck` passes)
- New types are exported from the main entry point
- At least 3 type guard tests pass

## 💡 Hints

- Look at `PasskeyCredential` as a reference for how types are structured
- Use `satisfies` keyword for type guard tests
- Keep types minimal — avoid adding fields that aren't used yet

## 🏷️ Difficulty

**Easy** — ~2–4 hours, TypeScript knowledge only, no Stellar/Soroban experience needed.

---
*This issue is part of [Drips Wave](https://drips.network/wave) — contributions may be eligible for bounty rewards.*

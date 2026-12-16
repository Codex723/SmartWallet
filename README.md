# Soroban Smart Wallet SDK

> **EXPERIMENTAL, NOT PRODUCTION, NOT SAFE FOR REAL FUNDS, DO NOT DEPLOY.**
> This is an unfinished, unaudited prototype. The Rust contract is unsafe:
>
> - Its WebAuthn/P-256 (ES256) helper returns `true` without verifying a
>   signature, and there is no `__check_auth`.
> - Guardian recovery counts listed guardians without verifying Ed25519
>   signatures and without rejecting duplicate entries.
> - Google recovery compares a caller supplied sub hash without verifying a
>   token. The SDK never verifies a Google JWT signature either.
> - Owner key derivation returns zeroes and address derivation is a
>   placeholder string.
> - The contract has not been compiled or tested in this pass (no Cargo
>   toolchain or registry cache was available offline, and there is no
>   Cargo lockfile), let alone deployed or independently reviewed.
>
> Because of that, every SDK path that used to fake success is disabled and
> throws: on chain passkey registration and login, account lookup,
> transaction signing, Google sign in, and Google and guardian recovery
> execution. No wallet address, account, signature or transaction hash is
> invented. The SDK is testnet only and requires a contract id with a valid
> StrKey checksum, which proves well formed text only, not that a contract
> exists or is owned by anyone.
>
> There is no complete UI, no database, and no preview. The React example
> is a single `src/App.tsx` with no `package.json`, wired to the disabled
> paths above. Counter and nonce stores are in memory only: they reset on
> restart and are not shared between instances, so durable replay
> protection needs a real database or a reviewed contract. Nothing here is
> a finished wallet, and no real funds should ever touch it.

## What does work, locally only

Offline TypeScript checks in `packages/sdk/src/security/`, covered by the
SDK tests. They move nothing and change no account:

- Stellar StrKey checksum validation for contract ids.
- WebAuthn assertion verification: client data, origin, relying party,
  user presence and verification flags, and the P-256 signature itself,
  plus a testnet challenge bound to the transaction bytes (at most 64 KiB
  of canonical base64; the XDR itself is not parsed, attestation is none).
- Guardian approval verification: real Ed25519 signatures over a domain
  separated, expiring request, distinct registered guardians only, at most
  32 guardians or approvals, optional single use nonce claim.
- Atomic counter and nonce store interfaces with in memory implementations
  for local tests.

## Layout

- `packages/sdk/`: TypeScript SDK and tests.
- `contracts/smart_wallet/`: unsafe Rust prototype described above.
- `examples/react-demo/src/App.tsx`: incomplete example, not runnable as
  shipped.

Earlier versions of this README linked docs pages, modules and an npm
package that are not in this repo and not verified as published. Those
claims are removed.

## Checks

From the repo root, with dependencies already installed: `npm run
typecheck`, `npm run lint`, `npm test`, `npm run build`. These cover the
TypeScript SDK only, not the Rust contract or the React example.

## What real completion needs

A reviewed contract with correct cryptographic verification and
`__check_auth`, durable replay state, a real authenticator test, contract
and SDK tests against testnet, a complete UI and database where needed,
and an independent security review before any value use.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT, Soroban Smart Wallet SDK Contributors

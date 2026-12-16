/**
 * On chain passkey paths, deliberately disabled.
 *
 * The Rust contract in this repo returns true from its WebAuthn helper
 * without verifying a P-256 signature, derives a zero owner key and a
 * placeholder address, and has no __check_auth. Simulating or submitting
 * against it would not create a safe wallet, so these entry points fail
 * closed before any browser ceremony or network call. The local checks in
 * ../security/webauthn verify assertions offline and move nothing.
 */
import {
  PasskeyRegistrationOptions,
  PasskeyLoginOptions,
  PasskeyAuthResult,
  SDKConfig,
  SorobanWalletError,
} from '../types';

export function isPasskeySupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    !!window.PublicKeyCredential &&
    typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
  );
}

export async function registerWithPasskey(
  _options: PasskeyRegistrationOptions,
  _config: SDKConfig,
): Promise<PasskeyAuthResult> {
  throw new SorobanWalletError(
    'CONTRACT_CALL_FAILED',
    'On chain passkey registration is disabled: the Rust contract has placeholder address and owner key derivation and no __check_auth. No wallet address was created.',
  );
}

export async function loginWithPasskey(
  _options: PasskeyLoginOptions,
  _config: SDKConfig,
): Promise<PasskeyAuthResult> {
  throw new SorobanWalletError(
    'CONTRACT_CALL_FAILED',
    'On chain passkey login is disabled: the Rust WebAuthn helper returns true without verifying a P-256 signature, and account lookup is not implemented. Use verifyPasskeyAssertion for a local check only.',
  );
}

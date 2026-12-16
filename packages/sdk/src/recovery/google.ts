/**
 * Google and guardian recovery execution, deliberately disabled.
 *
 * The old code decoded Google ID tokens without verifying the JWT signature,
 * the Rust contract compares a caller supplied sub hash without verifying a
 * token, and its guardian recovery counts entries without verifying Ed25519
 * signatures or rejecting duplicates. Every entry point here fails closed:
 * no token is trusted, no transaction is submitted, no hash is invented.
 * ../security/guardians verifies guardian signatures locally only.
 */
import {
  GoogleAuthOptions,
  GoogleRecoveryOptions,
  GuardianRecoveryOptions,
  RecoveryResult,
  SDKConfig,
  SocialSignInResult,
  SorobanWalletError,
} from '../types';

function disabled(detail: string): SorobanWalletError {
  return new SorobanWalletError('CONTRACT_CALL_FAILED', detail);
}

export async function signInWithGoogle(_options: GoogleAuthOptions): Promise<SocialSignInResult> {
  throw disabled('Google sign in is disabled: JWT signature verification is not implemented, so no ID token can be trusted.');
}

export async function handleGoogleRedirectCallback(_clientId: string): Promise<SocialSignInResult | null> {
  throw disabled('Google sign in is disabled: JWT signature verification is not implemented, so no ID token can be trusted.');
}

export async function recoverWithGoogle(
  _options: GoogleRecoveryOptions,
  _config: SDKConfig,
): Promise<RecoveryResult> {
  throw disabled('Google recovery execution is disabled: the JWT signature is never verified and the Rust contract compares a caller supplied sub hash. No hash was invented.');
}

export async function recoverWithGuardians(
  _options: GuardianRecoveryOptions,
  _config: SDKConfig,
): Promise<RecoveryResult> {
  throw disabled('Guardian recovery execution is disabled: the Rust contract counts guardians without verifying Ed25519 signatures or rejecting duplicates. Use verifyGuardianApprovals for a local check only. No hash was invented.');
}

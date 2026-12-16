/**
 * @module SorobanWalletSDK
 * Main entry point for the Soroban Smart Wallet SDK
 */

import { registerWithPasskey, loginWithPasskey, isPasskeySupported } from './auth/passkey';
import { signInWithGoogle, recoverWithGoogle, recoverWithGuardians, handleGoogleRedirectCallback } from './recovery/google';
import {
  SDKConfig,
  PasskeyRegistrationOptions,
  PasskeyLoginOptions,
  GoogleAuthOptions,
  GoogleRecoveryOptions,
  GuardianRecoveryOptions,
  SignTransactionOptions,
  SignedTransaction,
  SDKEventName,
  SDKEventHandler,
  SDKEvents,
  SorobanWalletError,
} from './types';
import { isValidContractId } from './security/strkey';
import { buildTestnetChallenge, createLocalPasskey, requestPasskeyAssertion, verifyPasskeyAssertion } from './security/webauthn';
import { recoveryRequestBytes, verifyGuardianApprovals } from './security/guardians';

export * from './types';
export { isPasskeySupported };
export { SmartWalletError } from './security/errors';
export type { ErrorCode } from './security/errors';
export { TESTNET_PASSPHRASE, base64urlToBytes, bytesToBase64url } from './security/encoding';
export { isValidContractId } from './security/strkey';
export { MemoryCounterStore, MemoryNonceStore, requireFreshCounter } from './security/replay';
export type { CounterStore, NonceStore } from './security/replay';
export { recoveryRequestBytes, verifyGuardianApprovals } from './security/guardians';
export type { GuardianApproval, RecoveryRequest } from './security/guardians';
export { buildTestnetChallenge, createLocalPasskey, derToRawLowSSignature, requestPasskeyAssertion, verifyPasskeyAssertion } from './security/webauthn';
export type { AssertionToVerify, LocalPasskey, PasskeyAssertion, VerifiedAssertion } from './security/webauthn';

// ─────────────────────────────────────────────
// SDK Class
// ─────────────────────────────────────────────

export class SorobanWalletSDK {
  private config: SDKConfig;
  private listeners: Map<string, SDKEventHandler<any>[]> = new Map();

  constructor(config: SDKConfig) {
    this.validateConfig(config);
    this.config = config;
  }

  // ── Auth ────────────────────────────────────

  auth = {
    registerWithPasskey: (options: PasskeyRegistrationOptions) =>
      registerWithPasskey(options, this.config),

    loginWithPasskey: (options: PasskeyLoginOptions = {}) =>
      loginWithPasskey(options, this.config),

    isPasskeySupported,
    createLocalPasskey,
    buildTestnetChallenge,
    requestPasskeyAssertion,
    verifyPasskeyAssertion,

    signTransaction: async (_options: SignTransactionOptions): Promise<SignedTransaction> => {
      throw new SorobanWalletError('CONTRACT_CALL_FAILED', 'Transaction signing is disabled: there is no reviewed contract or __check_auth to sign for.');
    },
  };

  // ── Recovery ────────────────────────────────

  recovery = {
    recoveryRequestBytes,
    verifyGuardianApprovals,
    signInWithGoogle: (options: GoogleAuthOptions) =>
      signInWithGoogle(options),

    handleGoogleRedirectCallback: (clientId: string) =>
      handleGoogleRedirectCallback(clientId),

    recoverWithGoogle: (options: GoogleRecoveryOptions) =>
      recoverWithGoogle(options, this.config),

    recoverWithGuardians: (options: GuardianRecoveryOptions) =>
      recoverWithGuardians(options, this.config),
  };

  // ── Events ──────────────────────────────────

  on<T extends SDKEventName>(event: T, handler: SDKEventHandler<T>): void {
    const existing = this.listeners.get(event) ?? [];
    if (existing.length >= 32) {
      throw new SorobanWalletError('INVALID_CONFIG', 'Too many listeners for one event (at most 32).');
    }
    this.listeners.set(event, [...existing, handler]);
  }

  off<T extends SDKEventName>(event: T, handler: SDKEventHandler<T>): void {
    const existing = this.listeners.get(event) ?? [];
    this.listeners.set(event, existing.filter((h) => h !== handler));
  }

  private emit<T extends SDKEventName>(event: T, payload: SDKEvents[T]): void {
    const handlers = this.listeners.get(event) ?? [];
    handlers.forEach((h) => h(payload));
  }

  // ── Config ──────────────────────────────────

  getConfig(): Readonly<SDKConfig> {
    return Object.freeze({ ...this.config });
  }

  private validateConfig(config: SDKConfig): void {
    if (config.network !== 'testnet') {
      throw new SorobanWalletError(
        'INVALID_CONFIG',
        'This experimental prototype is testnet only. Mainnet, futurenet and every other network are refused.',
      );
    }
    if (!config.contractId || !isValidContractId(config.contractId)) {
      throw new SorobanWalletError(
        'INVALID_CONFIG',
        'contractId is required and must be a Stellar contract id with a valid StrKey checksum. The checksum proves well formed text only, not deployment or ownership.',
      );
    }
    if (
      config.timeoutMs !== undefined &&
      (!Number.isInteger(config.timeoutMs) || config.timeoutMs < 1 || config.timeoutMs > 60000)
    ) {
      throw new SorobanWalletError('INVALID_CONFIG', 'timeoutMs must be an integer from 1 to 60000.');
    }
  }
}

export default SorobanWalletSDK;

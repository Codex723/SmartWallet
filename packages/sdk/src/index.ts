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

export * from './types';
export { isPasskeySupported };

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

    signTransaction: async (_options: SignTransactionOptions): Promise<SignedTransaction> => {
      // TODO: Sign using stored credential
      throw new SorobanWalletError('CONTRACT_CALL_FAILED', 'signTransaction not yet implemented');
    },
  };

  // ── Recovery ────────────────────────────────

  recovery = {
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
    if (!config.contractId) {
      throw new SorobanWalletError('INVALID_CONFIG', 'contractId is required in SDKConfig.');
    }
    if (!['mainnet', 'testnet', 'futurenet'].includes(config.network)) {
      throw new SorobanWalletError(
        'INVALID_CONFIG',
        `Invalid network "${config.network}". Must be mainnet, testnet, or futurenet.`,
      );
    }
  }
}

export default SorobanWalletSDK;

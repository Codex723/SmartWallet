/**
 * @module types
 * Soroban Smart Wallet SDK — Complete TypeScript Type Definitions
 *
 * Good First Issue: Add TypeScript type definitions for wallet auth methods
 * See: https://github.com/your-org/soroban-smart-wallet-sdk/issues/1
 */

// ─────────────────────────────────────────────
// Network & Configuration
// ─────────────────────────────────────────────

export type StellarNetwork = 'mainnet' | 'testnet' | 'futurenet';

export interface SDKConfig {
  /** Target Stellar network */
  network: StellarNetwork;
  /** Deployed SmartWallet contract ID */
  contractId: string;
  /** Optional custom RPC URL (defaults to public endpoints) */
  rpcUrl?: string;
  /** Optional custom Horizon URL */
  horizonUrl?: string;
  /** Timeout for contract calls in milliseconds (default: 30000) */
  timeoutMs?: number;
}

// ─────────────────────────────────────────────
// Wallet & Account Types
// ─────────────────────────────────────────────

export interface WalletAccount {
  /** Stellar public key (G...) */
  address: string;
  /** Human-readable username or email */
  username: string;
  /** Display name shown in UI */
  displayName: string;
  /** Auth method used to create this account */
  authMethod: AuthMethod;
  /** Unix timestamp of account creation */
  createdAt: number;
  /** Wallet metadata stored on-chain */
  metadata?: WalletMetadata;
}

export interface WalletMetadata {
  /** App-specific version for the wallet config */
  version: number;
  /** Whether guardian recovery is enabled */
  guardianRecoveryEnabled: boolean;
  /** Whether social recovery is enabled */
  socialRecoveryEnabled: boolean;
  /** List of guardian public keys */
  guardians?: string[];
}

export type AuthMethod = 'passkey' | 'google' | 'seed_phrase' | 'guardian';

// ─────────────────────────────────────────────
// Passkey / WebAuthn Types
// ─────────────────────────────────────────────

export interface PasskeyRegistrationOptions {
  /** User identifier (email or username) */
  username: string;
  /** Human-readable display name */
  displayName: string;
  /** Optional relying party name (defaults to window.location.hostname) */
  rpName?: string;
  /** Optional relying party ID */
  rpId?: string;
  /** Require resident key (passkey stored on device) */
  requireResidentKey?: boolean;
  /** User verification requirement */
  userVerification?: UserVerificationRequirement;
}

export interface PasskeyLoginOptions {
  /** Optional username hint for conditional UI */
  username?: string;
  /** User verification requirement */
  userVerification?: UserVerificationRequirement;
  /** Allow credentials to filter by */
  allowCredentials?: PasskeyCredentialDescriptor[];
}

export interface PasskeyCredential {
  /** Base64url-encoded credential ID */
  credentialId: string;
  /** Base64url-encoded public key in COSE format */
  publicKey: string;
  /** Authenticator attachment ('platform' | 'cross-platform') */
  authenticatorAttachment: AuthenticatorAttachment;
  /** Transports supported by this credential */
  transports?: AuthenticatorTransport[];
  /** Counter value for replay protection */
  counter: number;
  /** Unix timestamp of credential creation */
  createdAt: number;
}

export interface PasskeyCredentialDescriptor {
  /** Credential ID as Uint8Array */
  id: Uint8Array;
  /** Supported transports */
  transports?: AuthenticatorTransport[];
}

export interface PasskeyAuthResult {
  /** The authenticated wallet account */
  account: WalletAccount;
  /** The credential used for this auth */
  credential: PasskeyCredential;
  /** Soroban contract call result */
  contractResult: ContractAuthResult;
}

export type UserVerificationRequirement = 'required' | 'preferred' | 'discouraged';
export type AuthenticatorAttachment = 'platform' | 'cross-platform';
export type AuthenticatorTransport = 'usb' | 'nfc' | 'ble' | 'internal' | 'hybrid';

// ─────────────────────────────────────────────
// Social Sign-In (Google OAuth) Types
// ─────────────────────────────────────────────

export interface GoogleAuthOptions {
  /** Google OAuth 2.0 client ID */
  clientId: string;
  /** Redirect URI registered in Google Console */
  redirectUri?: string;
  /** OAuth scopes to request */
  scopes?: string[];
  /** Use popup flow instead of redirect */
  usePopup?: boolean;
}

export interface GoogleIdTokenPayload {
  /** Subject identifier (unique Google user ID) */
  sub: string;
  /** User's email address */
  email: string;
  /** Whether email is verified */
  email_verified: boolean;
  /** User's full name */
  name: string;
  /** Profile picture URL */
  picture?: string;
  /** Token issuer */
  iss: string;
  /** Audience (your client ID) */
  aud: string;
  /** Expiry timestamp */
  exp: number;
  /** Issued-at timestamp */
  iat: number;
}

export interface SocialSignInResult {
  /** Raw Google ID token (JWT) */
  idToken: string;
  /** Decoded token payload */
  payload: GoogleIdTokenPayload;
  /** Access token for Google APIs */
  accessToken?: string;
}

// ─────────────────────────────────────────────
// Key Recovery Types
// ─────────────────────────────────────────────

export interface RecoveryOptions {
  /** Wallet address to recover */
  walletAddress: string;
  /** New public key to authorize post-recovery */
  newPublicKey: string;
}

export interface GoogleRecoveryOptions extends RecoveryOptions {
  /** Google ID token proving ownership */
  idToken: string;
}

export interface GuardianRecoveryOptions extends RecoveryOptions {
  /** Signatures from guardian accounts */
  guardianSignatures: GuardianSignature[];
  /** Minimum number of guardians required (threshold) */
  threshold: number;
}

export interface GuardianSignature {
  /** Guardian's Stellar public key */
  guardianAddress: string;
  /** Ed25519 signature over the recovery payload */
  signature: string;
  /** Unix timestamp of signature (for freshness check) */
  signedAt: number;
}

export interface RecoveryResult {
  /** Whether recovery was successful */
  success: boolean;
  /** Updated wallet account post-recovery */
  account?: WalletAccount;
  /** Transaction hash of the recovery operation */
  txHash?: string;
  /** Error message if recovery failed */
  error?: string;
}

// ─────────────────────────────────────────────
// Transaction Signing Types
// ─────────────────────────────────────────────

export interface SignTransactionOptions {
  /** Stellar transaction XDR string */
  transactionXdr: string;
  /** Network passphrase */
  networkPassphrase?: string;
}

export interface SignedTransaction {
  /** Signed transaction XDR */
  signedXdr: string;
  /** Transaction hash */
  hash: string;
  /** Method used to sign */
  signedWith: AuthMethod;
}

// ─────────────────────────────────────────────
// Soroban Contract Types
// ─────────────────────────────────────────────

export interface ContractAuthResult {
  /** Whether the on-chain auth call succeeded */
  success: boolean;
  /** Soroban simulation result */
  simulationResult?: SorobanSimResult;
  /** Transaction XDR if submitted */
  txXdr?: string;
  /** Contract return value */
  returnValue?: unknown;
}

export interface SorobanSimResult {
  /** Gas used in stroops */
  cost: {
    cpuInstructions: string;
    memBytes: string;
  };
  /** Any events emitted */
  events: SorobanEvent[];
}

export interface SorobanEvent {
  /** Event type */
  type: 'contract' | 'system' | 'diagnostic';
  /** Contract ID that emitted the event */
  contractId?: string;
  /** Event topics (SCVal array) */
  topics: unknown[];
  /** Event data (SCVal) */
  data: unknown;
}

// ─────────────────────────────────────────────
// Error Types
// ─────────────────────────────────────────────

export type SDKErrorCode =
  | 'PASSKEY_NOT_SUPPORTED'
  | 'PASSKEY_REGISTRATION_FAILED'
  | 'PASSKEY_AUTH_FAILED'
  | 'GOOGLE_AUTH_FAILED'
  | 'RECOVERY_INSUFFICIENT_GUARDIANS'
  | 'RECOVERY_INVALID_SIGNATURE'
  | 'CONTRACT_CALL_FAILED'
  | 'NETWORK_ERROR'
  | 'INVALID_CONFIG'
  | 'WALLET_NOT_FOUND';

export class SorobanWalletError extends Error {
  constructor(
    public readonly code: SDKErrorCode,
    message: string,
    public readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'SorobanWalletError';
  }
}

// ─────────────────────────────────────────────
// Event Types (for SDK event emitter)
// ─────────────────────────────────────────────

export interface SDKEvents {
  'auth:registered': PasskeyAuthResult;
  'auth:loggedIn': PasskeyAuthResult;
  'auth:loggedOut': { address: string };
  'recovery:initiated': { walletAddress: string; method: AuthMethod };
  'recovery:completed': RecoveryResult;
  'tx:signed': SignedTransaction;
  'tx:submitted': { hash: string };
}

export type SDKEventName = keyof SDKEvents;
export type SDKEventHandler<T extends SDKEventName> = (payload: SDKEvents[T]) => void;

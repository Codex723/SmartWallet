export type ErrorCode =
  | "INVALID_CONFIG"
  | "INVALID_INPUT"
  | "TESTNET_ONLY"
  | "FEATURE_DISABLED"
  | "PASSKEY_NOT_SUPPORTED"
  | "VERIFICATION_FAILED";

export class SmartWalletError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = "SmartWalletError";
    this.code = code;
  }
}

export function disabled(feature: string, reason: string): never {
  throw new SmartWalletError(
    "FEATURE_DISABLED",
    `${feature} is disabled in this experimental testnet only prototype. ${reason}`,
  );
}

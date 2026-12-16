import { base64urlToBytes, domainMessage, utf8 } from "./encoding";
import { SmartWalletError } from "./errors";
import { isValidContractId } from "./strkey";
import type { NonceStore } from "./replay";

/**
 * Guardian approval verification for the experimental testnet prototype.
 *
 * The existing contract counts guardian entries without checking a single
 * signature, and the old SDK returned an invented transaction hash. This
 * module does the opposite: it verifies real Ed25519 signatures over a
 * domain separated, expiring recovery request, and it stops there.
 * Executing a recovery needs a reviewed contract that verifies the same
 * signatures on chain, so the SDK refuses that step. Verified approvals here move nothing and change no account.
 */

export interface RecoveryRequest {
  /** Testnet contract id the request is about. Format checked by the SDK. */
  contractId: string;
  /** Base64url public key material for the proposed new signer. */
  newSignerPublicKey: string;
  /** Base64url, 16 to 32 bytes, chosen fresh for this request. */
  nonce: string;
  /** Unix seconds. Requests live at most ten minutes. */
  expiresAt: number;
}

export interface GuardianApproval {
  /** Base64url raw 32 byte Ed25519 public key. */
  guardianPublicKey: string;
  /** Base64url 64 byte Ed25519 signature over recoveryRequestBytes. */
  signature: string;
}

function fail(message: string): never {
  throw new SmartWalletError("VERIFICATION_FAILED", message);
}

export function recoveryRequestBytes(request: RecoveryRequest): Uint8Array {
  if (!isValidContractId(request.contractId)) {
    throw new SmartWalletError("INVALID_INPUT", "contractId is not a Stellar contract id.");
  }
  const newSigner = base64urlToBytes(request.newSignerPublicKey, "newSignerPublicKey");
  if (newSigner.length === 0 || newSigner.length > 256) {
    throw new SmartWalletError("INVALID_INPUT", "newSignerPublicKey length is invalid.");
  }
  const nonce = base64urlToBytes(request.nonce, "nonce");
  if (nonce.length < 16 || nonce.length > 32) {
    throw new SmartWalletError("INVALID_INPUT", "nonce must be 16 to 32 bytes.");
  }
  if (!Number.isSafeInteger(request.expiresAt)) {
    throw new SmartWalletError("INVALID_INPUT", "expiresAt must be unix seconds.");
  }
  return domainMessage("guardian recovery request", [
    utf8(request.contractId),
    newSigner,
    nonce,
    utf8(String(request.expiresAt)),
  ]);
}

export async function verifyGuardianApprovals(options: {
  request: RecoveryRequest;
  registeredGuardianPublicKeys: string[];
  threshold: number;
  approvals: GuardianApproval[];
  /** Unix seconds, injectable for tests. */
  now?: number;
  /**
   * Optional single use nonce store. When supplied, a request that fully
   * verifies is claimed once and a replay is refused. Claiming happens
   * after signature checks so a bad request cannot burn a fresh nonce.
   * Without a store this stays a stateless local check, as before.
   */
  nonceStore?: NonceStore;
}): Promise<{ verifiedGuardians: string[] }> {
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (options.request.expiresAt <= now) fail("Recovery request has expired.");
  if (options.request.expiresAt > now + 600) {
    fail("Recovery request lives longer than ten minutes.");
  }

  if (options.registeredGuardianPublicKeys.length > 32 || options.approvals.length > 32) {
    throw new SmartWalletError("INVALID_INPUT", "Too many guardians or approvals.");
  }
  const registered = new Set<string>();
  for (const key of options.registeredGuardianPublicKeys) {
    if (base64urlToBytes(key, "registeredGuardianPublicKeys").length !== 32) {
      throw new SmartWalletError("INVALID_INPUT", "Guardian public keys must be 32 bytes.");
    }
    if (registered.has(key)) {
      throw new SmartWalletError("INVALID_INPUT", "Registered guardian list has a duplicate.");
    }
    registered.add(key);
  }
  if (
    !Number.isInteger(options.threshold) ||
    options.threshold < 1 ||
    options.threshold > registered.size
  ) {
    throw new SmartWalletError("INVALID_INPUT", "threshold must be between 1 and the guardian count.");
  }

  const message = recoveryRequestBytes(options.request);
  const seen = new Set<string>();
  for (const approval of options.approvals) {
    if (!registered.has(approval.guardianPublicKey)) {
      fail("Approval came from a guardian who is not registered.");
    }
    if (seen.has(approval.guardianPublicKey)) {
      fail("The same guardian approved more than once.");
    }
    seen.add(approval.guardianPublicKey);

    const signature = base64urlToBytes(approval.signature, "signature");
    if (signature.length !== 64) fail("Guardian signature must be 64 bytes.");
    let publicKey: CryptoKey;
    try {
      publicKey = await crypto.subtle.importKey(
        "raw",
        base64urlToBytes(approval.guardianPublicKey, "guardianPublicKey") as BufferSource,
        { name: "Ed25519" },
        false,
        ["verify"],
      );
    } catch {
      return fail("Ed25519 verification is not available in this runtime.");
    }
    const valid = await crypto.subtle.verify(
      { name: "Ed25519" },
      publicKey,
      signature as BufferSource,
      message as BufferSource,
    );
    if (!valid) fail("A guardian signature does not verify.");
  }

  if (seen.size < options.threshold) {
    fail(`Need ${options.threshold} distinct guardian approvals, got ${seen.size}.`);
  }
  if (options.nonceStore) {
    const key = `${options.request.contractId}:${options.request.nonce}`;
    if (!(await options.nonceStore.claim(key, options.request.expiresAt, now))) {
      fail("Recovery request nonce was already used.");
    }
  }
  return { verifiedGuardians: [...seen] };
}

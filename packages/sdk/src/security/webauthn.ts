import {
  base64ToBytes,
  base64urlToBytes,
  bytesToBase64url,
  concatBytes,
  domainMessage,
  equalBytes,
  sha256,
  utf8,
} from "./encoding";
import { SmartWalletError } from "./errors";

/**
 * Local WebAuthn work only, for the experimental testnet prototype.
 *
 * What is real here: ES256 passkey creation in a browser, a challenge bound
 * to exact transaction bytes and the testnet passphrase, and full local
 * verification of a WebAuthn assertion (client data, relying party, user
 * presence and verification flags, and the P-256 signature itself).
 *
 * What this is not: Stellar transaction signing. The Rust contract in this repo has
 * no __check_auth and its WebAuthn helper returns true without verifying,
 * so there is nothing safe to verify against and no auth entry is produced. The SDK refuses that step instead of faking it.
 */

const P256_ORDER = BigInt(
  "0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551",
);

function fail(message: string): never {
  throw new SmartWalletError("VERIFICATION_FAILED", message);
}

/**
 * Challenge for one exact set of transaction bytes. The caller supplies
 * base64 XDR; this prototype does not build, submit, or trust transactions,
 * it only binds a passkey assertion to those bytes on testnet.
 */
export async function buildTestnetChallenge(transactionXdrBase64: string): Promise<Uint8Array> {
  const xdr = base64ToBytes(transactionXdrBase64, "transactionXdrBase64");
  if (xdr.length === 0 || xdr.length > 65536) {
    throw new SmartWalletError("INVALID_INPUT", "transactionXdrBase64 is empty or over 64 KiB.");
  }
  return sha256(domainMessage("passkey assertion challenge", [xdr]));
}

function readDerInteger(der: Uint8Array, offset: number): { value: bigint; next: number } {
  if (der[offset] !== 0x02) fail("Signature is not a DER ECDSA signature.");
  const length = der[offset + 1];
  if (length === undefined || length === 0 || length > 33) fail("Signature integer length is invalid.");
  const start = offset + 2;
  const bytes = der.slice(start, start + length);
  if (bytes.length !== length) fail("Signature is truncated.");
  if ((bytes[0] ?? 0) & 0x80) fail("Signature integer is negative.");
  if (length > 1 && bytes[0] === 0 && !((bytes[1] ?? 0) & 0x80)) {
    fail("Signature integer is not minimally encoded.");
  }
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  return { value, next: start + length };
}

function to32Bytes(value: bigint): Uint8Array {
  const out = new Uint8Array(32);
  let rest = value;
  for (let i = 31; i >= 0; i -= 1) {
    out[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
}

/**
 * Strict DER parsing, range checks, and low S normalisation. Authenticators
 * may return either S form; Soroban style verifiers expect low S, and
 * normalising here also removes signature malleability.
 */
export function derToRawLowSSignature(der: Uint8Array): Uint8Array {
  if (der[0] !== 0x30 || der[1] === undefined || der[1] !== der.length - 2) {
    fail("Signature is not a DER ECDSA signature.");
  }
  const r = readDerInteger(der, 2);
  const s = readDerInteger(der, r.next);
  if (s.next !== der.length) fail("Signature has trailing bytes.");
  for (const value of [r.value, s.value]) {
    if (value <= 0n || value >= P256_ORDER) fail("Signature value is outside the P-256 order.");
  }
  const lowS = s.value > P256_ORDER / 2n ? P256_ORDER - s.value : s.value;
  return concatBytes(to32Bytes(r.value), to32Bytes(lowS));
}

export interface AssertionToVerify {
  /** SPKI public key from AuthenticatorAttestationResponse.getPublicKey(). */
  publicKeySpki: Uint8Array;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signatureDer: Uint8Array;
  expectedChallenge: Uint8Array;
  expectedOrigin: string;
  expectedRpId: string;
}

export interface VerifiedAssertion {
  counter: number;
  userVerified: true;
}

/**
 * Verifies a WebAuthn get assertion end to end and fails closed on every
 * mismatch. User verification is required, cross origin assertions are
 * refused, and the P-256 signature is checked over authenticatorData
 * followed by the SHA-256 of clientDataJSON, as WebAuthn specifies.
 * The caller must still compare the counter with the last counter it stored
 * for this credential; a stateless function cannot detect a cloned
 * authenticator on its own.
 */
export async function verifyPasskeyAssertion(input: AssertionToVerify): Promise<VerifiedAssertion> {
  let clientData: Record<string, unknown>;
  try {
    clientData = JSON.parse(new TextDecoder().decode(input.clientDataJSON)) as Record<string, unknown>;
  } catch {
    return fail("clientDataJSON is not valid JSON.");
  }
  if (clientData.type !== "webauthn.get") fail("clientDataJSON type is not webauthn.get.");
  if (clientData.challenge !== bytesToBase64url(input.expectedChallenge)) {
    fail("Assertion challenge does not match the expected testnet challenge.");
  }
  if (clientData.origin !== input.expectedOrigin) fail("Assertion origin does not match.");
  if (clientData.crossOrigin === true) fail("Cross origin assertions are refused.");

  const authData = input.authenticatorData;
  if (authData.length < 37) fail("authenticatorData is too short.");
  if (!equalBytes(authData.slice(0, 32), await sha256(utf8(input.expectedRpId)))) {
    fail("authenticatorData relying party hash does not match.");
  }
  const flags = authData[32] ?? 0;
  if (!(flags & 0x01)) fail("User presence flag is not set.");
  if (!(flags & 0x04)) fail("User verification flag is not set.");
  const counter = new DataView(authData.buffer, authData.byteOffset, authData.byteLength).getUint32(33, false);

  const rawSignature = derToRawLowSSignature(input.signatureDer);
  let publicKey: CryptoKey;
  try {
    publicKey = await crypto.subtle.importKey(
      "spki",
      input.publicKeySpki as BufferSource,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
  } catch {
    return fail("Public key is not a valid P-256 SPKI key.");
  }
  const signed = concatBytes(authData, await sha256(input.clientDataJSON));
  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    publicKey,
    rawSignature as BufferSource,
    signed as BufferSource,
  );
  if (!valid) fail("P-256 signature does not verify.");
  return { counter, userVerified: true };
}

export function isPasskeySupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential === "function" &&
    typeof navigator !== "undefined" &&
    !!navigator.credentials
  );
}

export interface LocalPasskey {
  credentialId: string;
  publicKeySpki: string;
  transports: string[];
}

/**
 * Creates a passkey in the browser and returns only public material.
 * Nothing is registered on chain and no account exists after this call.
 * ES256 only; the old RS256 fallback is gone because a Soroban passkey
 * contract verifies P-256, not RSA.
 */
export async function createLocalPasskey(options: {
  username: string;
  displayName: string;
  rpId?: string;
  rpName?: string;
}): Promise<LocalPasskey> {
  if (!isPasskeySupported()) {
    throw new SmartWalletError("PASSKEY_NOT_SUPPORTED", "WebAuthn is not available here.");
  }
  if (!options.username || !options.displayName) {
    throw new SmartWalletError("INVALID_INPUT", "username and displayName are required.");
  }
  if (utf8(options.username).length > 64) {
    throw new SmartWalletError("INVALID_INPUT", "username must be at most 64 bytes for WebAuthn.");
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: challenge as BufferSource,
      rp: { id: options.rpId ?? window.location.hostname, name: options.rpName ?? "SmartWallet testnet prototype" },
      user: {
        id: utf8(options.username) as BufferSource,
        name: options.username,
        displayName: options.displayName,
      },
      pubKeyCredParams: [{ alg: -7, type: "public-key" }],
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
      timeout: 60_000,
      attestation: "none",
    },
  })) as PublicKeyCredential | null;
  if (!credential) fail("The authenticator returned no credential.");
  const response = credential.response as AuthenticatorAttestationResponse;
  if (typeof response.getPublicKeyAlgorithm === "function" && response.getPublicKeyAlgorithm() !== -7) {
    fail("The authenticator did not create an ES256 credential.");
  }
  const publicKey = response.getPublicKey();
  if (!publicKey) fail("The browser did not expose the credential public key.");
  return {
    credentialId: bytesToBase64url(new Uint8Array(credential.rawId)),
    publicKeySpki: bytesToBase64url(new Uint8Array(publicKey)),
    transports: response.getTransports ? response.getTransports() : [],
  };
}

export interface PasskeyAssertion {
  credentialId: string;
  authenticatorData: string;
  clientDataJSON: string;
  signatureDer: string;
}

/** Asks the authenticator to sign a challenge built by buildTestnetChallenge. */
export async function requestPasskeyAssertion(options: {
  challenge: Uint8Array;
  credentialId?: string;
  rpId?: string;
}): Promise<PasskeyAssertion> {
  if (!isPasskeySupported()) {
    throw new SmartWalletError("PASSKEY_NOT_SUPPORTED", "WebAuthn is not available here.");
  }
  if (options.challenge.length !== 32) {
    throw new SmartWalletError("INVALID_INPUT", "challenge must be 32 bytes.");
  }
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge: options.challenge as BufferSource,
      rpId: options.rpId ?? window.location.hostname,
      userVerification: "required",
      timeout: 60_000,
      ...(options.credentialId
        ? {
            allowCredentials: [
              {
                id: base64urlToBytes(options.credentialId, "credentialId") as BufferSource,
                type: "public-key" as const,
              },
            ],
          }
        : {}),
    },
  })) as PublicKeyCredential | null;
  if (!credential) fail("The authenticator returned no assertion.");
  const response = credential.response as AuthenticatorAssertionResponse;
  return {
    credentialId: bytesToBase64url(new Uint8Array(credential.rawId)),
    authenticatorData: bytesToBase64url(new Uint8Array(response.authenticatorData)),
    clientDataJSON: bytesToBase64url(new Uint8Array(response.clientDataJSON)),
    signatureDer: bytesToBase64url(new Uint8Array(response.signature)),
  };
}

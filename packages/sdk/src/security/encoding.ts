import { SmartWalletError } from "./errors";

export const TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";
export const DOMAIN = "SmartWallet experimental testnet prototype v1";

export function bytesToBase64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64urlToBytes(value: string, field: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not valid base64url.`);
  }
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  let binary: string;
  try {
    binary = atob(padded);
  } catch {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not valid base64url.`);
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  if (bytesToBase64url(bytes) !== value) {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not canonical base64url.`);
  }
  return bytes;
}

export function base64ToBytes(value: string, field: string): Uint8Array {
  if (!value || !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length % 4 !== 0) {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not valid base64.`);
  }
  let binary: string;
  try {
    binary = atob(value);
  } catch {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not valid base64.`);
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  let roundTrip = "";
  for (const byte of bytes) roundTrip += String.fromCharCode(byte);
  if (btoa(roundTrip) !== value) {
    throw new SmartWalletError("INVALID_INPUT", `${field} is not canonical base64.`);
  }
  return bytes;
}

export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function equalBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

export async function sha256(bytes: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
}

export function utf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

/**
 * Length prefixed fields, so two different field splits can never produce
 * the same bytes. Every message starts with the prototype domain and the
 * Stellar testnet passphrase, so a signature made here cannot be replayed
 * as a mainnet or other application message.
 */
export function domainMessage(purpose: string, fields: Uint8Array[]): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const field of [utf8(DOMAIN), utf8(TESTNET_PASSPHRASE), utf8(purpose), ...fields]) {
    const length = new Uint8Array(4);
    new DataView(length.buffer).setUint32(0, field.length, false);
    parts.push(length, field);
  }
  return concatBytes(...parts);
}

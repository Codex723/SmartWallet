/**
 * Stellar StrKey checksum validation, offline and dependency free.
 * A contract id is base32(version byte 16 || 32 byte id || CRC16 XModem,
 * little endian). This proves the text is well formed and typo free only.
 * It does not prove a contract exists, is deployed, or is owned by anyone,
 * because this check makes no network calls.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Decode(value: string): Uint8Array | null {
  let bits = 0;
  let buffer = 0;
  const out: number[] = [];
  for (const ch of value) {
    const index = ALPHABET.indexOf(ch);
    if (index < 0) return null;
    buffer = ((buffer << 5) | index) & 0x1fff;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out.push((buffer >> bits) & 0xff);
    }
  }
  // Leftover bits must be zero padding, or the text is not canonical.
  if (bits > 0 && (buffer & ((1 << bits) - 1)) !== 0) return null;
  return Uint8Array.from(out);
}

function crc16XModem(bytes: Uint8Array): number {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let i = 0; i < 8; i += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

export function isValidContractId(value: string): boolean {
  if (!/^C[A-Z2-7]{55}$/.test(value)) return false;
  const decoded = base32Decode(value);
  if (!decoded || decoded.length !== 35 || decoded[0] !== 16) return false;
  const expected = crc16XModem(decoded.slice(0, 33));
  const stored = (decoded[33] ?? 0) | ((decoded[34] ?? 0) << 8);
  return expected === stored;
}

import assert from "node:assert/strict";
import { describe, it } from "vitest";
import {
  MemoryCounterStore,
  MemoryNonceStore,
  SorobanWalletSDK,
  buildTestnetChallenge,
  derToRawLowSSignature,
  isValidContractId,
  recoveryRequestBytes,
  requireFreshCounter,
  verifyGuardianApprovals,
  verifyPasskeyAssertion,
} from "../index";
import type { AssertionToVerify, RecoveryRequest } from "../index";

// Checksum test vector only. It is not a deployed contract.
const VECTOR = "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4";

/*
 * Keys in this file are ephemeral, in memory test material created per run
 * to prove verification accepts real signatures and rejects forged ones.
 * They are not wallet keys, are never exported as private keys, never
 * stored, and control nothing on any network.
 */

const P256_ORDER = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const ORIGIN = "https://prototype.example";
const RP_ID = "prototype.example";

function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}

function derInteger(value: bigint): Uint8Array {
  let hex = value.toString(16);
  if (hex.length % 2) hex = "0" + hex;
  let bytes = Uint8Array.from(Buffer.from(hex, "hex"));
  if ((bytes[0] ?? 0) & 0x80) bytes = Uint8Array.from([0, ...bytes]);
  return Uint8Array.from([0x02, bytes.length, ...bytes]);
}

function rawToDer(raw: Uint8Array): Uint8Array {
  const r = BigInt("0x" + Buffer.from(raw.slice(0, 32)).toString("hex"));
  const s = BigInt("0x" + Buffer.from(raw.slice(32)).toString("hex"));
  const body = Uint8Array.from([...derInteger(r), ...derInteger(s)]);
  return Uint8Array.from([0x30, body.length, ...body]);
}

async function makeAssertion(overrides: {
  origin?: string;
  rpId?: string;
  flags?: number;
  challenge?: Uint8Array;
  crossOrigin?: boolean;
} = {}): Promise<{ input: AssertionToVerify; rawSignature: Uint8Array }> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
    "sign",
    "verify",
  ]);
  const challenge = overrides.challenge ?? (await buildTestnetChallenge(Buffer.from("sample xdr bytes").toString("base64")));
  const clientDataJSON = new TextEncoder().encode(
    JSON.stringify({
      type: "webauthn.get",
      challenge: b64url(challenge),
      origin: overrides.origin ?? ORIGIN,
      crossOrigin: overrides.crossOrigin ?? false,
    }),
  );
  const rpHash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(overrides.rpId ?? RP_ID)),
  );
  const authenticatorData = new Uint8Array(37);
  authenticatorData.set(rpHash, 0);
  authenticatorData[32] = overrides.flags ?? 0x05;
  new DataView(authenticatorData.buffer).setUint32(33, 7, false);
  const clientHash = new Uint8Array(await crypto.subtle.digest("SHA-256", clientDataJSON));
  const signed = Uint8Array.from([...authenticatorData, ...clientHash]);
  const rawSignature = new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, signed),
  );
  return {
    rawSignature,
    input: {
      publicKeySpki: new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)),
      authenticatorData,
      clientDataJSON,
      signatureDer: rawToDer(rawSignature),
      expectedChallenge: challenge,
      expectedOrigin: ORIGIN,
      expectedRpId: RP_ID,
    },
  };
}

describe("challenge binding", () => {
  it("is deterministic and changes with the transaction bytes", async () => {
    const a = await buildTestnetChallenge(Buffer.from("one").toString("base64"));
    const again = await buildTestnetChallenge(Buffer.from("one").toString("base64"));
    const b = await buildTestnetChallenge(Buffer.from("two").toString("base64"));
    assert.deepEqual(a, again);
    assert.notDeepEqual(a, b);
    assert.equal(a.length, 32);
  });
  it("refuses malformed base64", async () => {
    await assert.rejects(buildTestnetChallenge("not base64!"), /base64/);
    await assert.rejects(buildTestnetChallenge(""), /base64/);
  });
});

describe("passkey assertion verification", () => {
  it("accepts a real ES256 assertion", async () => {
    const { input } = await makeAssertion();
    assert.deepEqual(await verifyPasskeyAssertion(input), { counter: 7, userVerified: true });
  });
  it("rejects a forged signature", async () => {
    const { input } = await makeAssertion();
    const other = await makeAssertion();
    await assert.rejects(
      verifyPasskeyAssertion({ ...input, signatureDer: other.input.signatureDer }),
      /does not verify|outside/,
    );
  });
  it("rejects the wrong origin", async () => {
    const { input } = await makeAssertion({ origin: "https://evil.example" });
    await assert.rejects(verifyPasskeyAssertion(input), /origin/);
  });
  it("rejects the wrong relying party", async () => {
    const { input } = await makeAssertion({ rpId: "evil.example" });
    await assert.rejects(verifyPasskeyAssertion(input), /relying party/);
  });
  it("rejects an assertion for different transaction bytes", async () => {
    const { input } = await makeAssertion();
    const expectedChallenge = await buildTestnetChallenge(Buffer.from("other tx").toString("base64"));
    await assert.rejects(verifyPasskeyAssertion({ ...input, expectedChallenge }), /challenge/);
  });
  it("requires user verification, not just presence", async () => {
    const { input } = await makeAssertion({ flags: 0x01 });
    await assert.rejects(verifyPasskeyAssertion(input), /User verification/);
  });
  it("refuses cross origin assertions", async () => {
    const { input } = await makeAssertion({ crossOrigin: true });
    await assert.rejects(verifyPasskeyAssertion(input), /Cross origin/);
  });
  it("refuses trailing bytes in the DER signature", async () => {
    const { input } = await makeAssertion();
    const padded = Uint8Array.from([...input.signatureDer, 0]);
    await assert.rejects(verifyPasskeyAssertion({ ...input, signatureDer: padded }), /DER/);
  });
  it("normalises high S to low S", async () => {
    const { rawSignature } = await makeAssertion();
    const s = BigInt("0x" + Buffer.from(rawSignature.slice(32)).toString("hex"));
    const flipped = P256_ORDER - s;
    const flippedRaw = Uint8Array.from([
      ...rawSignature.slice(0, 32),
      ...Buffer.from(flipped.toString(16).padStart(64, "0"), "hex"),
    ]);
    assert.deepEqual(derToRawLowSSignature(rawToDer(rawSignature)), derToRawLowSSignature(rawToDer(flippedRaw)));
  });
});

describe("guardian approvals", () => {
  const now = 1_800_000_000;
  const request: RecoveryRequest = {
    contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4", // checksum test vector, not a deployed contract
    newSignerPublicKey: b64url(new Uint8Array(32).fill(9)),
    nonce: b64url(new Uint8Array(16).fill(3)),
    expiresAt: now + 300,
  };

  async function guardian() {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" } as Algorithm, false, [
      "sign",
      "verify",
    ])) as CryptoKeyPair;
    const publicKey = b64url(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
    const approve = async (req: RecoveryRequest = request) => ({
      guardianPublicKey: publicKey,
      signature: b64url(
        new Uint8Array(
          await crypto.subtle.sign({ name: "Ed25519" }, pair.privateKey, recoveryRequestBytes(req) as BufferSource),
        ),
      ),
    });
    return { publicKey, approve };
  }

  it("accepts two distinct registered guardians", async () => {
    const [a, b, c] = [await guardian(), await guardian(), await guardian()];
    const result = await verifyGuardianApprovals({
      request,
      registeredGuardianPublicKeys: [a.publicKey, b.publicKey, c.publicKey],
      threshold: 2,
      approvals: [await a.approve(), await b.approve()],
      now,
    });
    assert.equal(result.verifiedGuardians.length, 2);
  });
  it("rejects the same guardian twice", async () => {
    const a = await guardian();
    await assert.rejects(
      verifyGuardianApprovals({
        request,
        registeredGuardianPublicKeys: [a.publicKey],
        threshold: 1,
        approvals: [await a.approve(), await a.approve()],
        now,
      }),
      /more than once/,
    );
  });
  it("rejects an unregistered guardian", async () => {
    const [a, stranger] = [await guardian(), await guardian()];
    await assert.rejects(
      verifyGuardianApprovals({
        request,
        registeredGuardianPublicKeys: [a.publicKey],
        threshold: 1,
        approvals: [await stranger.approve()],
        now,
      }),
      /not registered/,
    );
  });
  it("rejects a signature over a different request", async () => {
    const a = await guardian();
    const other = { ...request, newSignerPublicKey: b64url(new Uint8Array(32).fill(1)) };
    await assert.rejects(
      verifyGuardianApprovals({
        request,
        registeredGuardianPublicKeys: [a.publicKey],
        threshold: 1,
        approvals: [await a.approve(other)],
        now,
      }),
      /does not verify/,
    );
  });
  it("rejects expired and long lived requests", async () => {
    const a = await guardian();
    for (const expiresAt of [now - 1, now + 3600]) {
      await assert.rejects(
        verifyGuardianApprovals({
          request: { ...request, expiresAt },
          registeredGuardianPublicKeys: [a.publicKey],
          threshold: 1,
          approvals: [],
          now,
        }),
        /expired|ten minutes/,
      );
    }
  });
  it("enforces the threshold", async () => {
    const [a, b] = [await guardian(), await guardian()];
    await assert.rejects(
      verifyGuardianApprovals({
        request,
        registeredGuardianPublicKeys: [a.publicKey, b.publicKey],
        threshold: 2,
        approvals: [await a.approve()],
        now,
      }),
      /distinct/,
    );
  });
});


describe("contract id checksum", () => {
  it("accepts a valid StrKey and refuses typos, accounts and junk", () => {
    assert.equal(isValidContractId(VECTOR), true);
    assert.equal(isValidContractId(VECTOR.slice(0, 55) + "5"), false);
    assert.equal(isValidContractId("C" + "A".repeat(55)), false);
    assert.equal(isValidContractId("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"), false);
    assert.equal(isValidContractId(""), false);
  });
});

describe("counter and nonce replay", () => {
  it("accepts first and advancing counters, refuses replay and regression", async () => {
    const store = new MemoryCounterStore();
    await requireFreshCounter(store, "cred", 5);
    await requireFreshCounter(store, "cred", 6);
    await assert.rejects(() => requireFreshCounter(store, "cred", 6));
    await assert.rejects(() => requireFreshCounter(store, "cred", 3));
    await requireFreshCounter(store, "other", 1);
  });
  it("allows always zero authenticators and refuses non uint32", async () => {
    const store = new MemoryCounterStore();
    await requireFreshCounter(store, "z", 0);
    await requireFreshCounter(store, "z", 0);
    await assert.rejects(() => requireFreshCounter(store, "z", -1));
    await assert.rejects(() => requireFreshCounter(store, "z", 1.5));
    await assert.rejects(() => requireFreshCounter(store, "z", 0x100000000));
  });
  it("claims a nonce once, then again only after expiry", async () => {
    const store = new MemoryNonceStore();
    assert.equal(await store.claim("k", 1000, 900), true);
    assert.equal(await store.claim("k", 1000, 901), false);
    assert.equal(await store.claim("k", 2000, 1001), true);
  });
});

describe("caps and challenge limits", () => {
  it("refuses challenge input over 64 KiB and accepts exactly 64 KiB", async () => {
    assert.equal((await buildTestnetChallenge(Buffer.alloc(65536).toString("base64"))).length, 32);
    await assert.rejects(buildTestnetChallenge(Buffer.alloc(65537).toString("base64")), /64 KiB/);
  });
  it("refuses more than 32 guardians or approvals", async () => {
    const now = 1_800_000_000;
    const request: RecoveryRequest = {
      contractId: VECTOR,
      newSignerPublicKey: b64url(new Uint8Array(32).fill(9)),
      nonce: b64url(new Uint8Array(16).fill(3)),
      expiresAt: now + 300,
    };
    const keys = Array.from({ length: 33 }, (_, i) => b64url(new Uint8Array(32).fill(i + 1)));
    await assert.rejects(
      verifyGuardianApprovals({ request, registeredGuardianPublicKeys: keys, threshold: 1, approvals: [], now }),
      /Too many/,
    );
    await assert.rejects(
      verifyGuardianApprovals({
        request,
        registeredGuardianPublicKeys: keys.slice(0, 1),
        threshold: 1,
        approvals: Array.from({ length: 33 }, () => ({ guardianPublicKey: keys[0] as string, signature: b64url(new Uint8Array(64)) })),
        now,
      }),
      /Too many/,
    );
  });
});

describe("disabled fake success paths stay disabled", () => {
  it("every on chain and Google entry point throws instead of inventing a result", async () => {
    const sdk = new SorobanWalletSDK({ network: "testnet", contractId: VECTOR });
    await assert.rejects(sdk.auth.registerWithPasskey({ username: "a", displayName: "A" }), /disabled/);
    await assert.rejects(sdk.auth.loginWithPasskey(), /disabled/);
    await assert.rejects(sdk.auth.signTransaction({ transactionXdr: "AAAA" }), /disabled/);
    await assert.rejects(sdk.recovery.signInWithGoogle({ clientId: "x" }), /disabled/);
    await assert.rejects(sdk.recovery.handleGoogleRedirectCallback("x"), /disabled/);
    await assert.rejects(
      sdk.recovery.recoverWithGoogle({ idToken: "a.b.c", walletAddress: "G", newPublicKey: "G" }),
      /disabled/,
    );
    await assert.rejects(
      sdk.recovery.recoverWithGuardians({ walletAddress: "G", newPublicKey: "G", guardianSignatures: [], threshold: 1 }),
      /disabled/,
    );
  });
});

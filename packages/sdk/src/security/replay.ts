import { SmartWalletError } from "./errors";

/**
 * Replay and clone detection state the stateless verifiers cannot keep.
 *
 * The interfaces are deliberately atomic operations, not get then set, so a
 * real database adapter can implement each one as a single conditional
 * write and two concurrent requests cannot both pass. The in memory
 * implementations below are for local tests and a single process demo only:
 * they reset on restart and are not shared between instances. No database
 * is connected here, and nothing in this module touches a chain.
 */
export interface CounterStore {
  /** Record counter only if it advances the stored value. True if accepted. */
  advance(credentialId: string, counter: number): Promise<boolean>;
}

export interface NonceStore {
  /** Claim key once, until expiresAt (unix seconds). True if this call won. */
  claim(key: string, expiresAt: number, now: number): Promise<boolean>;
}

function checkCounter(counter: number): void {
  if (!Number.isInteger(counter) || counter < 0 || counter > 0xffffffff) {
    throw new SmartWalletError("INVALID_INPUT", "Authenticator counter is not a uint32.");
  }
}

export class MemoryCounterStore implements CounterStore {
  private readonly counters = new Map<string, number>();

  async advance(credentialId: string, counter: number): Promise<boolean> {
    if (!credentialId) throw new SmartWalletError("INVALID_INPUT", "credentialId is empty.");
    checkCounter(counter);
    const stored = this.counters.get(credentialId);
    if (stored === undefined) {
      this.counters.set(credentialId, counter);
      return true;
    }
    // Many authenticators always report 0. WebAuthn clone detection is
    // simply unavailable for those; refusing every login would be wrong.
    if (stored === 0 && counter === 0) return true;
    if (counter <= stored) return false;
    this.counters.set(credentialId, counter);
    return true;
  }
}

export class MemoryNonceStore implements NonceStore {
  private readonly claimed = new Map<string, number>();

  async claim(key: string, expiresAt: number, now: number): Promise<boolean> {
    if (!key) throw new SmartWalletError("INVALID_INPUT", "Nonce key is empty.");
    for (const [k, expiry] of this.claimed) if (expiry <= now) this.claimed.delete(k);
    if (this.claimed.has(key)) return false;
    this.claimed.set(key, expiresAt);
    return true;
  }
}

/** Throw unless the store accepted this counter for this credential. */
export async function requireFreshCounter(
  store: CounterStore,
  credentialId: string,
  counter: number,
): Promise<void> {
  checkCounter(counter);
  if (!(await store.advance(credentialId, counter))) {
    throw new SmartWalletError(
      "VERIFICATION_FAILED",
      "Authenticator counter did not advance. Possible cloned authenticator or replay.",
    );
  }
}

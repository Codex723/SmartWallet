import { describe, expect, it } from 'vitest';
import { SorobanWalletSDK } from '../index';

// Checksum test vector only. It is not a deployed contract and proves
// well formed StrKey text only.
const VECTOR = 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4';

describe('SorobanWalletSDK (experimental)', () => {
  it('requires a contract id with a valid StrKey checksum', () => {
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: '' })).toThrow(/contractId/);
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: 'CEXAMPLE' })).toThrow(/StrKey/);
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: 'C' + 'A'.repeat(55) })).toThrow(/StrKey/);
    expect(new SorobanWalletSDK({ network: 'testnet', contractId: VECTOR }).getConfig().network).toBe('testnet');
  });

  it('is testnet only', () => {
    for (const network of ['mainnet', 'futurenet', 'devnet'] as never[]) {
      expect(() => new SorobanWalletSDK({ network, contractId: VECTOR })).toThrow(/testnet only/);
    }
  });

  it('caps timeoutMs', () => {
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: VECTOR, timeoutMs: 60001 })).toThrow(/timeoutMs/);
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: VECTOR, timeoutMs: 0 })).toThrow(/timeoutMs/);
  });

  it('does not pretend transaction signing is implemented', async () => {
    const sdk = new SorobanWalletSDK({ network: 'testnet', contractId: VECTOR });
    await expect(sdk.auth.signTransaction({ transactionXdr: 'AAAA' })).rejects.toThrow(/disabled/);
  });
});

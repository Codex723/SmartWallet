import { describe, expect, it } from 'vitest';
import { SorobanWalletSDK } from '../index';

describe('SorobanWalletSDK (experimental)', () => {
  it('requires a contract id', () => {
    expect(() => new SorobanWalletSDK({ network: 'testnet', contractId: '' })).toThrow(/contractId/);
  });

  it('rejects an unknown network', () => {
    expect(
      () => new SorobanWalletSDK({ network: 'devnet' as never, contractId: 'CEXAMPLE' }),
    ).toThrow(/Invalid network/);
  });

  it('does not pretend transaction signing is implemented', async () => {
    const sdk = new SorobanWalletSDK({ network: 'testnet', contractId: 'CEXAMPLE' });
    await expect(sdk.auth.signTransaction({ transactionXdr: 'AAAA' })).rejects.toThrow(
      /not yet implemented/,
    );
  });
});

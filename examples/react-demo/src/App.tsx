/**
 * React Demo — Soroban Smart Wallet SDK
 * Shows: Passkey registration, login, and Google recovery
 */

import { useState } from 'react';
import { SorobanWalletSDK, WalletAccount, SorobanWalletError } from '@soroban-wallet/sdk';

const sdk = new SorobanWalletSDK({
  network: 'testnet',
  contractId: 'YOUR_DEPLOYED_CONTRACT_ID',
});

type Screen = 'home' | 'register' | 'login' | 'recovery' | 'wallet';

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [account, setAccount] = useState<WalletAccount | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Registration ────────────────────────────

  async function handleRegister(username: string, displayName: string) {
    setLoading(true);
    setError(null);
    try {
      const result = await sdk.auth.registerWithPasskey({ username, displayName });
      setAccount(result.account);
      setScreen('wallet');
    } catch (err) {
      setError(err instanceof SorobanWalletError ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  // ── Login ────────────────────────────────────

  async function handleLogin() {
    setLoading(true);
    setError(null);
    try {
      const result = await sdk.auth.loginWithPasskey();
      setAccount(result.account);
      setScreen('wallet');
    } catch (err) {
      setError(err instanceof SorobanWalletError ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  // ── Google Recovery ──────────────────────────

  async function handleGoogleRecovery(walletAddress: string, newPublicKey: string) {
    setLoading(true);
    setError(null);
    try {
      const signIn = await sdk.recovery.signInWithGoogle({
        clientId: 'YOUR_GOOGLE_CLIENT_ID',
        usePopup: true,
      });

      const result = await sdk.recovery.recoverWithGoogle({
        idToken: signIn.idToken,
        walletAddress,
        newPublicKey,
      });

      if (result.success && result.account) {
        setAccount(result.account);
        setScreen('wallet');
      } else {
        setError(result.error ?? 'Recovery failed');
      }
    } catch (err) {
      setError(err instanceof SorobanWalletError ? err.message : 'Recovery failed');
    } finally {
      setLoading(false);
    }
  }

  // ── Render ───────────────────────────────────

  return (
    <div style={styles.app}>
      <header style={styles.header}>
        <h1 style={styles.title}>🔐 Soroban Smart Wallet</h1>
        <p style={styles.subtitle}>Passkey-powered Stellar wallet</p>
      </header>

      {error && (
        <div style={styles.error}>
          ⚠️ {error}
          <button onClick={() => setError(null)} style={styles.dismissBtn}>✕</button>
        </div>
      )}

      {screen === 'home' && (
        <HomeScreen
          onRegister={() => setScreen('register')}
          onLogin={() => setScreen('login')}
          onRecover={() => setScreen('recovery')}
        />
      )}

      {screen === 'register' && (
        <RegisterScreen
          onSubmit={handleRegister}
          onBack={() => setScreen('home')}
          loading={loading}
        />
      )}

      {screen === 'login' && (
        <LoginScreen
          onLogin={handleLogin}
          onBack={() => setScreen('home')}
          loading={loading}
        />
      )}

      {screen === 'recovery' && (
        <RecoveryScreen
          onRecover={handleGoogleRecovery}
          onBack={() => setScreen('home')}
          loading={loading}
        />
      )}

      {screen === 'wallet' && account && (
        <WalletScreen
          account={account}
          onLogout={() => { setAccount(null); setScreen('home'); }}
        />
      )}
    </div>
  );
}

// ── Sub-components ──────────────────────────────

function HomeScreen({ onRegister, onLogin, onRecover }: {
  onRegister: () => void;
  onLogin: () => void;
  onRecover: () => void;
}) {
  return (
    <div style={styles.card}>
      <h2>Welcome</h2>
      <p>Sign in with your device's biometrics — no seed phrase needed.</p>
      <button style={styles.btnPrimary} onClick={onRegister}>Create Wallet</button>
      <button style={styles.btnSecondary} onClick={onLogin}>Sign In with Passkey</button>
      <button style={styles.btnGhost} onClick={onRecover}>Recover with Google</button>
    </div>
  );
}

function RegisterScreen({ onSubmit, onBack, loading }: {
  onSubmit: (username: string, displayName: string) => void;
  onBack: () => void;
  loading: boolean;
}) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  return (
    <div style={styles.card}>
      <button style={styles.backBtn} onClick={onBack}>← Back</button>
      <h2>Create Wallet</h2>
      <input
        style={styles.input}
        placeholder="Email or username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <input
        style={styles.input}
        placeholder="Display name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
      />
      <button
        style={styles.btnPrimary}
        onClick={() => onSubmit(username, displayName)}
        disabled={loading || !username || !displayName}
      >
        {loading ? 'Creating…' : '🔑 Create with Passkey'}
      </button>
    </div>
  );
}

function LoginScreen({ onLogin, onBack, loading }: {
  onLogin: () => void;
  onBack: () => void;
  loading: boolean;
}) {
  return (
    <div style={styles.card}>
      <button style={styles.backBtn} onClick={onBack}>← Back</button>
      <h2>Sign In</h2>
      <p>Use your device's biometric authenticator to sign in.</p>
      <button style={styles.btnPrimary} onClick={onLogin} disabled={loading}>
        {loading ? 'Authenticating…' : '🔐 Sign In with Passkey'}
      </button>
    </div>
  );
}

function RecoveryScreen({ onRecover, onBack, loading }: {
  onRecover: (walletAddress: string, newPublicKey: string) => void;
  onBack: () => void;
  loading: boolean;
}) {
  const [walletAddress, setWalletAddress] = useState('');
  const [newPublicKey, setNewPublicKey] = useState('');
  return (
    <div style={styles.card}>
      <button style={styles.backBtn} onClick={onBack}>← Back</button>
      <h2>Recover Wallet</h2>
      <p>Sign in with Google to recover your wallet.</p>
      <input
        style={styles.input}
        placeholder="Wallet address (G...)"
        value={walletAddress}
        onChange={(e) => setWalletAddress(e.target.value)}
      />
      <input
        style={styles.input}
        placeholder="New public key (G...)"
        value={newPublicKey}
        onChange={(e) => setNewPublicKey(e.target.value)}
      />
      <button
        style={styles.btnGoogle}
        onClick={() => onRecover(walletAddress, newPublicKey)}
        disabled={loading || !walletAddress || !newPublicKey}
      >
        {loading ? 'Recovering…' : '🔗 Continue with Google'}
      </button>
    </div>
  );
}

function WalletScreen({ account, onLogout }: { account: WalletAccount; onLogout: () => void }) {
  return (
    <div style={styles.card}>
      <h2>Your Wallet</h2>
      <div style={styles.walletInfo}>
        <p><strong>Name:</strong> {account.displayName}</p>
        <p><strong>Address:</strong> <code style={styles.address}>{account.address}</code></p>
        <p><strong>Auth method:</strong> {account.authMethod}</p>
      </div>
      <button style={styles.btnSecondary} onClick={onLogout}>Sign Out</button>
    </div>
  );
}

// ── Styles ──────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
  app: { maxWidth: 480, margin: '0 auto', padding: '2rem 1rem', fontFamily: 'system-ui, sans-serif' },
  header: { textAlign: 'center', marginBottom: '2rem' },
  title: { fontSize: '1.75rem', margin: 0 },
  subtitle: { color: '#666', margin: '0.5rem 0 0' },
  card: { background: '#fff', borderRadius: 12, padding: '2rem', boxShadow: '0 2px 12px rgba(0,0,0,0.08)', display: 'flex', flexDirection: 'column', gap: '1rem' },
  error: { background: '#fff3cd', border: '1px solid #ffc107', borderRadius: 8, padding: '0.75rem 1rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  dismissBtn: { background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem' },
  btnPrimary: { background: '#6366f1', color: '#fff', border: 'none', borderRadius: 8, padding: '0.75rem 1.5rem', fontSize: '1rem', cursor: 'pointer', fontWeight: 600 },
  btnSecondary: { background: '#f1f5f9', color: '#334155', border: 'none', borderRadius: 8, padding: '0.75rem 1.5rem', fontSize: '1rem', cursor: 'pointer' },
  btnGhost: { background: 'none', color: '#6366f1', border: '1px solid #6366f1', borderRadius: 8, padding: '0.75rem 1.5rem', fontSize: '1rem', cursor: 'pointer' },
  btnGoogle: { background: '#4285f4', color: '#fff', border: 'none', borderRadius: 8, padding: '0.75rem 1.5rem', fontSize: '1rem', cursor: 'pointer', fontWeight: 600 },
  input: { border: '1px solid #e2e8f0', borderRadius: 8, padding: '0.75rem', fontSize: '1rem', width: '100%', boxSizing: 'border-box' as const },
  backBtn: { background: 'none', border: 'none', cursor: 'pointer', color: '#6366f1', padding: 0, fontSize: '0.9rem' },
  walletInfo: { background: '#f8fafc', borderRadius: 8, padding: '1rem' },
  address: { fontSize: '0.75rem', wordBreak: 'break-all' as const },
};

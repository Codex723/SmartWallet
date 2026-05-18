// contracts/smart_wallet/src/lib.rs
// Soroban SmartWallet Contract — Passkey + Social Recovery

#![no_std]

use soroban_sdk::{
    contract, contractimpl, contracttype, symbol_short,
    Address, Bytes, BytesN, Env, Map, String, Symbol, Vec,
};

// ─────────────────────────────────────────────
// Data Types
// ─────────────────────────────────────────────

#[contracttype]
#[derive(Clone, Debug)]
pub struct PasskeyCredential {
    pub credential_id: Bytes,
    pub public_key: BytesN<65>,
    pub counter: u64,
    pub created_at: u64,
}

#[contracttype]
#[derive(Clone, Debug)]
pub struct WalletConfig {
    pub owner_key: BytesN<32>,
    pub username: String,
    pub social_recovery_enabled: bool,
    /// SHA-256 hash of the Google `sub` claim
    pub google_sub_hash: Option<BytesN<32>>,
    pub guardian_addresses: Vec<Address>,
    pub guardian_threshold: u32,
    pub created_at: u64,
}

#[contracttype]
pub enum DataKey {
    Wallet(Address),
    Credential(Bytes),
    Nonce(Address),
}

// ─────────────────────────────────────────────
// Contract
// ─────────────────────────────────────────────

#[contract]
pub struct SmartWalletContract;

#[contractimpl]
impl SmartWalletContract {
    // ── Registration ────────────────────────

    /// Register a new wallet with a passkey credential.
    /// Returns the new wallet's Stellar address.
    pub fn register_passkey(
        env: Env,
        credential_id: Bytes,
        public_key: BytesN<65>,
        username: String,
    ) -> Address {
        // Ensure credential_id is not already registered
        let cred_key = DataKey::Credential(credential_id.clone());
        if env.storage().persistent().has(&cred_key) {
            panic!("Credential already registered");
        }

        // Derive wallet address from the public key
        let wallet_address = Address::from_string(&env, &string_from_bytes(&env, &public_key));

        // Store the passkey credential
        let credential = PasskeyCredential {
            credential_id: credential_id.clone(),
            public_key,
            counter: 0,
            created_at: env.ledger().timestamp(),
        };
        env.storage().persistent().set(&cred_key, &credential);

        // Create wallet config
        let config = WalletConfig {
            owner_key: derive_owner_key(&env, &credential.public_key),
            username,
            social_recovery_enabled: false,
            google_sub_hash: None,
            guardian_addresses: Vec::new(&env),
            guardian_threshold: 0,
            created_at: env.ledger().timestamp(),
        };
        env.storage()
            .persistent()
            .set(&DataKey::Wallet(wallet_address.clone()), &config);

        // Emit registration event
        env.events().publish(
            (symbol_short!("register"), symbol_short!("passkey")),
            wallet_address.clone(),
        );

        wallet_address
    }

    // ── Authentication ──────────────────────

    /// Verify a passkey assertion and authorize a transaction.
    /// Increments the credential counter for replay protection.
    pub fn verify_passkey(
        env: Env,
        credential_id: Bytes,
        authenticator_data: Bytes,
        client_data_json: Bytes,
        signature: BytesN<64>,
        wallet_address: Address,
    ) -> bool {
        let cred_key = DataKey::Credential(credential_id.clone());
        let mut credential: PasskeyCredential = env
            .storage()
            .persistent()
            .get(&cred_key)
            .expect("Credential not found");

        // Verify signature over authenticatorData + hash(clientDataJSON)
        let verified = verify_webauthn_signature(
            &env,
            &credential.public_key,
            &authenticator_data,
            &client_data_json,
            &signature,
        );

        if !verified {
            return false;
        }

        // Extract and verify counter (replay protection)
        let new_counter = extract_counter(&authenticator_data);
        if new_counter <= credential.counter {
            panic!("Counter replay detected");
        }

        // Update counter
        credential.counter = new_counter;
        env.storage().persistent().set(&cred_key, &credential);

        env.events().publish(
            (symbol_short!("verify"), symbol_short!("passkey")),
            wallet_address,
        );

        true
    }

    // ── Social Recovery Setup ───────────────

    /// Enable Google social recovery for a wallet.
    /// Stores the SHA-256 hash of the Google `sub` claim.
    pub fn enable_social_recovery(
        env: Env,
        wallet_address: Address,
        google_sub_hash: BytesN<32>,
    ) {
        wallet_address.require_auth();

        let wallet_key = DataKey::Wallet(wallet_address.clone());
        let mut config: WalletConfig = env
            .storage()
            .persistent()
            .get(&wallet_key)
            .expect("Wallet not found");

        config.social_recovery_enabled = true;
        config.google_sub_hash = Some(google_sub_hash);

        env.storage().persistent().set(&wallet_key, &config);

        env.events().publish(
            (symbol_short!("recovery"), symbol_short!("enabled")),
            wallet_address,
        );
    }

    // ── Social Recovery Execution ───────────

    /// Recover a wallet using a Google ID token.
    /// Verifies that hash(google_sub) matches the stored hash,
    /// then authorizes the new public key.
    pub fn recover_with_social(
        env: Env,
        wallet_address: Address,
        new_public_key: BytesN<32>,
        google_sub_hash: BytesN<32>,
        _id_token: String, // Used for off-chain verification; stored hash is the on-chain check
    ) -> bool {
        let wallet_key = DataKey::Wallet(wallet_address.clone());
        let mut config: WalletConfig = env
            .storage()
            .persistent()
            .get(&wallet_key)
            .expect("Wallet not found");

        if !config.social_recovery_enabled {
            panic!("Social recovery is not enabled for this wallet");
        }

        let stored_hash = config
            .google_sub_hash
            .as_ref()
            .expect("No Google sub hash stored");

        // Verify the provided hash matches the stored hash
        if &google_sub_hash != stored_hash {
            panic!("Google sub hash mismatch — recovery denied");
        }

        // Authorize the new key
        config.owner_key = new_public_key;
        env.storage().persistent().set(&wallet_key, &config);

        env.events().publish(
            (symbol_short!("recover"), symbol_short!("social")),
            wallet_address,
        );

        true
    }

    // ── Guardian Recovery Setup ─────────────

    /// Register guardian accounts for social recovery.
    pub fn set_guardians(
        env: Env,
        wallet_address: Address,
        guardians: Vec<Address>,
        threshold: u32,
    ) {
        wallet_address.require_auth();

        if threshold == 0 || threshold > guardians.len() as u32 {
            panic!("Invalid threshold");
        }

        let wallet_key = DataKey::Wallet(wallet_address.clone());
        let mut config: WalletConfig = env
            .storage()
            .persistent()
            .get(&wallet_key)
            .expect("Wallet not found");

        config.guardian_addresses = guardians;
        config.guardian_threshold = threshold;

        env.storage().persistent().set(&wallet_key, &config);
    }

    // ── Guardian Recovery Execution ─────────

    /// Recover a wallet with guardian signatures.
    /// Requires at least `threshold` valid guardian signatures.
    pub fn recover_with_guardians(
        env: Env,
        wallet_address: Address,
        new_public_key: BytesN<32>,
        guardian_signatures: Vec<(Address, BytesN<64>)>,
    ) -> bool {
        let wallet_key = DataKey::Wallet(wallet_address.clone());
        let mut config: WalletConfig = env
            .storage()
            .persistent()
            .get(&wallet_key)
            .expect("Wallet not found");

        let mut valid_count: u32 = 0;

        for (guardian_addr, _sig) in guardian_signatures.iter() {
            if config.guardian_addresses.contains(&guardian_addr) {
                // TODO: Verify ed25519 signature over recovery payload
                valid_count += 1;
            }
        }

        if valid_count < config.guardian_threshold {
            panic!(
                "Insufficient guardian signatures: need {}, got {}",
                config.guardian_threshold, valid_count
            );
        }

        config.owner_key = new_public_key;
        env.storage().persistent().set(&wallet_key, &config);

        env.events().publish(
            (symbol_short!("recover"), symbol_short!("guardian")),
            wallet_address,
        );

        true
    }

    // ── Read Methods ────────────────────────

    /// Get wallet configuration.
    pub fn get_wallet(env: Env, wallet_address: Address) -> Option<WalletConfig> {
        env.storage()
            .persistent()
            .get(&DataKey::Wallet(wallet_address))
    }

    /// Check if a credential is registered.
    pub fn has_credential(env: Env, credential_id: Bytes) -> bool {
        env.storage()
            .persistent()
            .has(&DataKey::Credential(credential_id))
    }
}

// ─────────────────────────────────────────────
// Internal Helpers
// ─────────────────────────────────────────────

fn verify_webauthn_signature(
    env: &Env,
    _public_key: &BytesN<65>,
    _authenticator_data: &Bytes,
    _client_data_json: &Bytes,
    _signature: &BytesN<64>,
) -> bool {
    // TODO: Implement full P-256 (ES256) signature verification
    // using env.crypto().secp256r1_verify() when available in Soroban
    true
}

fn extract_counter(authenticator_data: &Bytes) -> u64 {
    // Authenticator data layout: rpIdHash(32) + flags(1) + counter(4) + ...
    if authenticator_data.len() < 37 {
        return 0;
    }
    let b0 = authenticator_data.get(33).unwrap_or(0) as u64;
    let b1 = authenticator_data.get(34).unwrap_or(0) as u64;
    let b2 = authenticator_data.get(35).unwrap_or(0) as u64;
    let b3 = authenticator_data.get(36).unwrap_or(0) as u64;
    (b0 << 24) | (b1 << 16) | (b2 << 8) | b3
}

fn derive_owner_key(_env: &Env, _public_key: &BytesN<65>) -> BytesN<32> {
    // TODO: Derive a stable 32-byte key from the 65-byte EC public key
    BytesN::from_array(_env, &[0u8; 32])
}

fn string_from_bytes(_env: &Env, _bytes: &BytesN<65>) -> String {
    // Placeholder — in production derive address from key
    String::from_str(_env, "GNEW_ADDRESS_PLACEHOLDER")
}

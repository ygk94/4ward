// Copyright (c) 2026 Hugo Thomas, Clément Darmon, Lancelot Watelle. All rights reserved. See LICENSE.
//! Admin : transfert d'admin en deux temps, garde et pause, mise à jour du code avec délai, contrôle du déploiement.
//!
//! La pause bloque ce qui fait entrer de l'argent ou du risque (`deposit_lp`, `deposit_senior`, `open_hedge`), la
//! clôture anticipée (`close_early`, qui exerce une option au cours du moment : un cours aberrant ne doit pas pouvoir
//! être encaissé, faille TM-46) et `settle_and_pay` (appel à un routeur externe). Retraits, `settle`, `claim` et
//! lectures restent ouverts : l'argent des gens revient toujours par le règlement à l'échéance.
//!
//! Mise à jour du code en deux temps (faille TM-01) : `propose_upgrade` annonce le hash, `upgrade` ne l'applique
//! qu'après `UPGRADE_DELAY_SECS`. Pendant ce délai, les LPs voient l'annonce (événement) et peuvent sortir ; l'admin
//! ou la garde peut l'annuler.
use crate::pricing::OracleClient;
use crate::{DataKey, PRICE_DECIMALS};
use soroban_sdk::{contracterror, contractevent, contracttype, panic_with_error, Address, BytesN, ContractExecutable, Env,
};

/// Erreurs de l'admin. Codes 400+ (Vault 100+, Paiement 200+, Pricing 300+).
/// Ne jamais réutiliser un numéro : ajouter à la suite.
#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum AdminError {
    /// Dépôt ou ouverture de couverture pendant la pause.
    Paused = 400,
    /// Acceptation ou annulation sans proposition en cours.
    NoPendingAdmin = 401,
    /// `pause` demandée par une adresse qui n'est ni la garde ni l'admin.
    NotGuardian = 402,
    /// L'oracle ne publie pas ses prix avec 14 décimales.
    InvalidOracleDecimals = 403,
    /// La garde doit être une clé distincte de l'admin.
    GuardianIsAdmin = 404,
    /// Fonction pas encore branchée. N'est plus renvoyé depuis que la liste blanche `Role::Sme` est branchée
    /// (B9, côté couvertures) ; numéro gardé pour ne jamais le réutiliser.
    NotImplemented = 405,
    /// L'USDC passé au constructeur n'a pas 7 décimales (tous les montants en dépendent).
    InvalidUsdcDecimals = 406,
    /// `upgrade` ou `cancel_upgrade` sans mise à jour annoncée par `propose_upgrade`.
    NoPendingUpgrade = 407,
    /// `upgrade` avant la fin du délai `UPGRADE_DELAY_SECS` suivant l'annonce.
    UpgradeNotReady = 408,
    /// `upgrade` avec un hash différent de celui annoncé.
    UpgradeHashMismatch = 409,
    /// `cancel_upgrade` signé par une adresse qui n'est ni l'admin ni la garde.
    NotAdminOrGuardian = 410,
}

/// Délai entre l'annonce d'une mise à jour du code et son application : 48 h en production, 5 min dans la
/// version de démo (feature `demo`, testnet) pour pouvoir le montrer.
pub const UPGRADE_DELAY_SECS: u64 = if cfg!(feature = "demo") { 300 } else { 172_800 };

/// Mise à jour du code annoncée : hash du nouveau WASM et date à partir de laquelle elle peut être appliquée.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PendingUpgrade {
    pub wasm_hash: BytesN<32>,
    pub ready_at: u64,
}

#[contracttype]
enum AdminKey {
    PendingAdmin,
    Guardian,
    Paused,
    PendingUpgrade,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminProposed {
    #[topic]
    pub current: Address,
    #[topic]
    pub proposed: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminTransferred {
    #[topic]
    pub previous: Address,
    #[topic]
    pub new_admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AdminProposalCancelled {
    #[topic]
    pub proposed: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct GuardianSet {
    #[topic]
    pub guardian: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Paused {
    #[topic]
    pub by: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Unpaused {
    #[topic]
    pub by: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Upgraded {
    pub new_wasm_hash: BytesN<32>,
}

/// Mise à jour du code annoncée : applicable à partir de `ready_at`.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct UpgradeProposed {
    pub new_wasm_hash: BytesN<32>,
    pub ready_at: u64,
}

/// Mise à jour annoncée annulée (admin ou garde).
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct UpgradeCancelled {
    pub new_wasm_hash: BytesN<32>,
    #[topic]
    pub by: Address,
}

// ---- contrôles appelés par lib.rs ----

/// Refuse un oracle dont les prix n'ont pas 14 décimales (toute la formule de prix en dépend).
pub(crate) fn check_oracle_decimals(env: &Env, oracle: &Address) {
    if OracleClient::new(env, oracle).decimals() != PRICE_DECIMALS {
        panic_with_error!(env, AdminError::InvalidOracleDecimals);
    }
}

/// Refuse un USDC qui n'a pas 7 décimales (`AMOUNT_DECIMALS`) : tous les montants du pool en dépendent.
pub(crate) fn check_usdc_decimals(env: &Env, usdc: &Address) {
    if soroban_sdk::token::TokenClient::new(env, usdc).decimals() != crate::AMOUNT_DECIMALS {
        panic_with_error!(env, AdminError::InvalidUsdcDecimals);
    }
}

pub(crate) fn require_not_paused(env: &Env) {
    if paused(env) {
        panic_with_error!(env, AdminError::Paused);
    }
}

/// La garde ne peut pas devenir admin (sinon une seule clé ferait les deux rôles).
fn require_not_guardian(env: &Env, who: &Address) {
    if guardian(env).as_ref() == Some(who) {
        panic_with_error!(env, AdminError::GuardianIsAdmin);
    }
}

// ---- transfert d'admin ----

/// Refuse `GuardianIsAdmin` (404) si `new_admin` est la garde.
pub(crate) fn propose_admin(env: &Env, new_admin: &Address) {
    let current = crate::admin(env);
    current.require_auth();
    require_not_guardian(env, new_admin);
    env.storage().instance().set(&AdminKey::PendingAdmin, new_admin);
    AdminProposed { current, proposed: new_admin.clone() }.publish(env);
}

/// Signée par l'admin proposé : il reçoit le rôle, l'ancien admin perd ses droits.
/// Refuse `GuardianIsAdmin` (404) si le proposé est devenu la garde depuis la proposition.
pub(crate) fn accept_admin(env: &Env) {
    let new_admin = pending_admin(env).unwrap_or_else(|| panic_with_error!(env, AdminError::NoPendingAdmin));
    new_admin.require_auth();
    require_not_guardian(env, &new_admin);
    let previous = crate::admin(env);
    let s = env.storage().instance();
    s.set(&DataKey::Admin, &new_admin);
    s.remove(&AdminKey::PendingAdmin);
    // une mise à jour annoncée par l'ancien admin ne passe pas au nouveau : il doit l'annoncer lui-même (délai neuf)
    s.remove(&AdminKey::PendingUpgrade);
    AdminTransferred { previous, new_admin }.publish(env);
}

pub(crate) fn cancel_admin_proposal(env: &Env) {
    crate::admin(env).require_auth();
    let proposed = pending_admin(env).unwrap_or_else(|| panic_with_error!(env, AdminError::NoPendingAdmin));
    env.storage().instance().remove(&AdminKey::PendingAdmin);
    AdminProposalCancelled { proposed }.publish(env);
}

pub(crate) fn pending_admin(env: &Env) -> Option<Address> {
    env.storage().instance().get(&AdminKey::PendingAdmin)
}

// ---- garde et pause ----

pub(crate) fn set_guardian(env: &Env, guardian: &Address) {
    let admin = crate::admin(env);
    admin.require_auth();
    if *guardian == admin {
        panic_with_error!(env, AdminError::GuardianIsAdmin);
    }
    env.storage().instance().set(&AdminKey::Guardian, guardian);
    GuardianSet { guardian: guardian.clone() }.publish(env);
}

pub(crate) fn guardian(env: &Env) -> Option<Address> {
    env.storage().instance().get(&AdminKey::Guardian)
}

/// Garde ou admin, signature de `caller`.
pub(crate) fn pause(env: &Env, caller: &Address) {
    caller.require_auth();
    if *caller != crate::admin(env) && guardian(env).as_ref() != Some(caller) {
        panic_with_error!(env, AdminError::NotGuardian);
    }
    env.storage().instance().set(&AdminKey::Paused, &true);
    Paused { by: caller.clone() }.publish(env);
}

/// Admin seul.
pub(crate) fn unpause(env: &Env) {
    let admin = crate::admin(env);
    admin.require_auth();
    env.storage().instance().set(&AdminKey::Paused, &false);
    Unpaused { by: admin }.publish(env);
}

pub(crate) fn paused(env: &Env) -> bool {
    env.storage().instance().get(&AdminKey::Paused).unwrap_or(false)
}

// ---- mise à jour du code ----

/// Admin : annonce une mise à jour du code, applicable dans `UPGRADE_DELAY_SECS`. Remplace une annonce en cours
/// (le délai repart de zéro). Le hash n'a pas besoin d'être déjà téléversé à l'annonce.
pub(crate) fn propose_upgrade(env: &Env, new_wasm_hash: &BytesN<32>) {
    crate::admin(env).require_auth();
    let ready_at = env.ledger().timestamp().saturating_add(UPGRADE_DELAY_SECS);
    let pending = PendingUpgrade { wasm_hash: new_wasm_hash.clone(), ready_at };
    env.storage().instance().set(&AdminKey::PendingUpgrade, &pending);
    UpgradeProposed { new_wasm_hash: new_wasm_hash.clone(), ready_at }.publish(env);
}

/// Admin ou garde : annule la mise à jour annoncée (la garde peut opposer son veto, pas en proposer).
pub(crate) fn cancel_upgrade(env: &Env, caller: &Address) {
    caller.require_auth();
    if *caller != crate::admin(env) && guardian(env).as_ref() != Some(caller) {
        panic_with_error!(env, AdminError::NotAdminOrGuardian);
    }
    let pending = pending_upgrade(env).unwrap_or_else(|| panic_with_error!(env, AdminError::NoPendingUpgrade));
    env.storage().instance().remove(&AdminKey::PendingUpgrade);
    UpgradeCancelled { new_wasm_hash: pending.wasm_hash, by: caller.clone() }.publish(env);
}

pub(crate) fn pending_upgrade(env: &Env) -> Option<PendingUpgrade> {
    env.storage().instance().get(&AdminKey::PendingUpgrade)
}

/// Admin : applique la mise à jour annoncée, une fois le délai écoulé, avec exactement le hash annoncé. Remplace le
/// WASM du contrat ; adresse et données inchangées. Le hash doit être téléversé.
pub(crate) fn upgrade(env: &Env, new_wasm_hash: &BytesN<32>) {
    crate::admin(env).require_auth();
    let pending = pending_upgrade(env).unwrap_or_else(|| panic_with_error!(env, AdminError::NoPendingUpgrade));
    if pending.wasm_hash != *new_wasm_hash {
        panic_with_error!(env, AdminError::UpgradeHashMismatch);
    }
    if env.ledger().timestamp() < pending.ready_at {
        panic_with_error!(env, AdminError::UpgradeNotReady);
    }
    env.storage().instance().remove(&AdminKey::PendingUpgrade);
    env.deployer().update_current_contract(ContractExecutable::Wasm(new_wasm_hash.clone()));
    Upgraded { new_wasm_hash: new_wasm_hash.clone() }.publish(env);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{Pool, PoolClient, Role, Side};
    use mock_oracle::{Asset as OracleAsset, MockOracle, MockOracleClient};
    use soroban_sdk::testutils::{Address as _, Events as _, MockAuth, MockAuthInvoke};
    use soroban_sdk::token::StellarAssetClient;
    use soroban_sdk::{contract, contractimpl, Event as _, IntoVal, Symbol};

    #[contract]
    struct EightDecimalsOracle;

    #[contractimpl]
    impl EightDecimalsOracle {
        pub fn decimals(_env: Env) -> u32 {
            8
        }
    }

    struct Setup {
        env: Env,
        admin: Address,
        pool: Address,
        usdc: Address,
    }

    impl Setup {
        fn client(&self) -> PoolClient<'_> {
            PoolClient::new(&self.env, &self.pool)
        }
    }

    fn setup() -> Setup {
        let env = Env::default();
        env.mock_all_auths();
        let admin = Address::generate(&env);
        let usdc = env.register_stellar_asset_contract_v2(admin.clone()).address();
        let oracle = env.register(MockOracle, (&admin,));
        MockOracleClient::new(&env, &oracle)
            .set_price(&OracleAsset::Other(Symbol::new(&env, "MXN")), &5_500_000_000_000);
        let pool = env.register(Pool, (&admin, &usdc, &oracle, 50u32));
        crate::hedge::relax_rules_for_tests(&env, &pool);
        Setup { env, admin, pool, usdc }
    }

    fn assert_admin_error<T, E: core::fmt::Debug>(
        r: Result<T, Result<soroban_sdk::Error, E>>,
        code: AdminError,
    ) {
        match r {
            Err(Ok(e)) => assert_eq!(e, soroban_sdk::Error::from_contract_error(code as u32)),
            _ => panic!("erreur {:?} attendue", code),
        }
    }

    // ---- décimales de l'oracle ----

    #[test]
    #[should_panic(expected = "Error(Contract, #403)")]
    fn constructor_rejects_oracle_without_14_decimals() {
        let env = Env::default();
        let admin = Address::generate(&env);
        let usdc = env.register_stellar_asset_contract_v2(admin.clone()).address();
        let oracle = env.register(EightDecimalsOracle, ());
        env.register(Pool, (&admin, &usdc, &oracle, 50u32));
    }

    #[test]
    fn constructor_accepts_14_decimals_oracle() {
        let s = setup();
        assert_eq!(s.client().get_admin(), s.admin);
    }

    // ---- transfert d'admin ----

    #[test]
    fn two_step_transfer_needs_new_admin_signature() {
        let s = setup();
        let c = s.client();
        let new_admin = Address::generate(&s.env);

        c.propose_admin(&new_admin);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [AdminProposed { current: s.admin.clone(), proposed: new_admin.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert_eq!(c.pending_admin(), Some(new_admin.clone()));
        // proposé n'est pas encore admin
        assert_eq!(c.get_admin(), s.admin);

        c.accept_admin();
        assert_eq!(s.env.auths()[0].0, new_admin);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [AdminTransferred { previous: s.admin.clone(), new_admin: new_admin.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert_eq!(c.get_admin(), new_admin);
        assert_eq!(c.pending_admin(), None);
    }

    #[test]
    fn accept_fails_without_new_admin_signature() {
        let s = setup();
        let c = s.client();
        let new_admin = Address::generate(&s.env);
        c.propose_admin(&new_admin);

        // seul l'ancien admin signe : refusé
        s.env.mock_auths(&[MockAuth {
            address: &s.admin,
            invoke: &MockAuthInvoke {
                contract: &s.pool,
                fn_name: "accept_admin",
                args: ().into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(c.try_accept_admin().is_err());
        assert_eq!(c.get_admin(), s.admin);
    }

    #[test]
    fn old_admin_loses_rights_after_transfer() {
        let s = setup();
        let c = s.client();
        let new_admin = Address::generate(&s.env);
        c.propose_admin(&new_admin);
        c.accept_admin();

        // l'ancien admin seul signe set_spread : refusé
        s.env.mock_auths(&[MockAuth {
            address: &s.admin,
            invoke: &MockAuthInvoke {
                contract: &s.pool,
                fn_name: "set_spread",
                args: (60u32,).into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(c.try_set_spread(&60).is_err());

        s.env.mock_all_auths();
        c.set_spread(&60);
        assert_eq!(s.env.auths()[0].0, new_admin);
    }

    #[test]
    fn cancel_proposal() {
        let s = setup();
        let c = s.client();
        let new_admin = Address::generate(&s.env);
        assert_admin_error(c.try_cancel_admin_proposal(), AdminError::NoPendingAdmin);
        assert_admin_error(c.try_accept_admin(), AdminError::NoPendingAdmin);

        c.propose_admin(&new_admin);
        c.cancel_admin_proposal();
        assert_eq!(s.env.auths()[0].0, s.admin);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [AdminProposalCancelled { proposed: new_admin.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert_eq!(c.pending_admin(), None);
        assert_admin_error(c.try_accept_admin(), AdminError::NoPendingAdmin);
        assert_eq!(c.get_admin(), s.admin);
    }

    #[test]
    fn guardian_cannot_be_proposed_as_admin() {
        let s = setup();
        let c = s.client();
        let guardian = Address::generate(&s.env);
        c.set_guardian(&guardian);
        assert_admin_error(c.try_propose_admin(&guardian), AdminError::GuardianIsAdmin);
        assert_eq!(c.pending_admin(), None);
    }

    #[test]
    fn proposed_admin_made_guardian_cannot_accept() {
        let s = setup();
        let c = s.client();
        let x = Address::generate(&s.env);
        c.propose_admin(&x);
        c.set_guardian(&x);
        assert_admin_error(c.try_accept_admin(), AdminError::GuardianIsAdmin);
        assert_eq!(c.get_admin(), s.admin);
    }

    // ---- garde et pause ----

    #[test]
    fn guardian_must_differ_from_admin() {
        let s = setup();
        assert_admin_error(s.client().try_set_guardian(&s.admin), AdminError::GuardianIsAdmin);
    }

    #[test]
    fn guardian_pauses_only_admin_unpauses() {
        let s = setup();
        let c = s.client();
        let guardian = Address::generate(&s.env);
        let stranger = Address::generate(&s.env);

        c.set_guardian(&guardian);
        assert_eq!(s.env.auths()[0].0, s.admin);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [GuardianSet { guardian: guardian.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert_eq!(c.guardian(), Some(guardian.clone()));
        assert!(!c.paused());

        assert_admin_error(c.try_pause(&stranger), AdminError::NotGuardian);

        c.pause(&guardian);
        assert_eq!(s.env.auths()[0].0, guardian);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [Paused { by: guardian.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert!(c.paused());

        // la garde ne peut ni reprendre ni changer un réglage
        s.env.mock_auths(&[MockAuth {
            address: &guardian,
            invoke: &MockAuthInvoke {
                contract: &s.pool,
                fn_name: "unpause",
                args: ().into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(c.try_unpause().is_err());
        s.env.mock_auths(&[MockAuth {
            address: &guardian,
            invoke: &MockAuthInvoke {
                contract: &s.pool,
                fn_name: "set_spread",
                args: (60u32,).into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(c.try_set_spread(&60).is_err());

        s.env.mock_all_auths();
        c.unpause();
        assert_eq!(s.env.auths()[0].0, s.admin);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [Unpaused { by: s.admin.clone() }.to_xdr(&s.env, &s.pool)]
        );
        assert!(!c.paused());
    }

    #[test]
    fn admin_can_pause_without_guardian() {
        let s = setup();
        s.client().pause(&s.admin);
        assert!(s.client().paused());
    }

    #[test]
    fn pause_blocks_deposits_opening_and_early_close_not_exits() {
        let s = setup();
        let c = s.client();
        let lp = Address::generate(&s.env);
        c.set_allowed(&Role::Lp, &lp, &true);
        let owner = Address::generate(&s.env);
        c.set_allowed(&Role::Sme, &owner, &true);
        let usdc_admin = StellarAssetClient::new(&s.env, &s.usdc);
        usdc_admin.mint(&lp, &2_000_000_000_000);
        usdc_admin.mint(&owner, &1_000_000_000_000);
        let mxn = Symbol::new(&s.env, "MXN");
        c.set_rate(&mxn, &700);
        c.set_rate(&Symbol::new(&s.env, "USD"), &400);
        c.set_min_cap(&mxn, &500);

        let shares = c.deposit_lp(&lp, &1_000_000_000_000);
        c.set_senior_deposits_open(&true); // dépôts senior fermés par défaut (B5)
        let senior = c.deposit_senior(&lp, &100_000_000_000);
        let id = c.open_hedge(&owner, &owner, &mxn, &Side::BuyCurrency, &10_000_000_000_000, &(90 * 86_400), &1000, &None);

        c.pause(&s.admin);
        assert_admin_error(c.try_deposit_lp(&lp, &1_000_000_000), AdminError::Paused);
        assert_admin_error(c.try_deposit_senior(&lp, &1_000_000_000), AdminError::Paused);
        assert_admin_error(
            c.try_open_hedge(&owner, &owner, &mxn, &Side::BuyCurrency, &10_000_000_000_000, &(90 * 86_400), &1000, &None),
            AdminError::Paused,
        );

        // clôture anticipée et paiement en une transaction bloqués (TM-46) ; retraits et lectures toujours possibles
        assert_admin_error(c.try_close_early(&id), AdminError::Paused);
        assert_admin_error(c.try_settle_and_pay(&id, &1, &u64::MAX), AdminError::Paused);
        assert!(c.withdraw(&lp, &(shares / 2)) > 0);
        assert!(c.withdraw_senior(&lp, &senior) > 0);
        c.capacity();
        c.quote(&mxn, &Side::BuyCurrency, &10_000_000_000_000, &(90 * 86_400), &1000);

        c.unpause();
        c.deposit_lp(&lp, &1_000_000_000);
        c.close_early(&id);
    }

    // ---- événements des réglages de pricing ----

    #[test]
    fn pricing_settings_emit_events() {
        use crate::pricing::{MinCapSet, RateSet, SpreadSet};
        let s = setup();
        let c = s.client();
        let mxn = Symbol::new(&s.env, "MXN");
        c.set_rate(&mxn, &700);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [RateSet { currency: mxn.clone(), rate_bps: 700 }.to_xdr(&s.env, &s.pool)]
        );
        c.set_min_cap(&mxn, &500);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [MinCapSet { currency: mxn.clone(), cap_bps: 500 }.to_xdr(&s.env, &s.pool)]
        );
        c.set_spread(&60);
        assert_eq!(
            s.env.events().all().filter_by_contract(&s.pool),
            [SpreadSet { spread_bps: 60 }.to_xdr(&s.env, &s.pool)]
        );
    }

    // ---- mise à jour du code ----

    #[test]
    fn upgrade_requires_admin() {
        let s = setup();
        let stranger = Address::generate(&s.env);
        let hash = BytesN::from_array(&s.env, &[7u8; 32]);
        s.env.mock_auths(&[MockAuth {
            address: &stranger,
            invoke: &MockAuthInvoke {
                contract: &s.pool,
                fn_name: "upgrade",
                args: (hash.clone(),).into_val(&s.env),
                sub_invokes: &[],
            },
        }]);
        assert!(s.client().try_upgrade(&hash).is_err());
    }
}

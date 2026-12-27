#![no_std]

use soroban_sdk::{
    contract, contractimpl, symbol_short, token, Address, BytesN, ContractExecutable, Env,
};

#[contract]
pub struct Invoice;

#[contractimpl]
impl Invoice {
    pub fn __constructor(env: Env, admin: Address) {
        env.storage()
            .instance()
            .set(&symbol_short!("admin"), &admin);
    }

    pub fn upgrade(env: Env, hash: BytesN<32>) {
        let admin: Address = env
            .storage()
            .instance()
            .get(&symbol_short!("admin"))
            .unwrap();
        admin.require_auth();
        env.deployer()
            .update_current_contract(ContractExecutable::Wasm(hash));
    }

    // Zero means unpaid. A receipt records which version settled the invoice.
    pub fn receipt(env: Env, payer: Address, id: u32) -> u32 {
        env.storage().persistent().get(&(payer, id)).unwrap_or(0)
    }

    pub fn pay(
        env: Env,
        payer: Address,
        id: u32,
        asset: Address,
        vendor: Address,
        amount: i128,
    ) -> u32 {
        payer.require_auth();
        assert!(amount > 0 && payer != vendor, "invalid payment");
        let key = (payer.clone(), id);
        assert!(!env.storage().persistent().has(&key), "already paid");
        let version: u32 = if cfg!(feature = "v2") { 2 } else { 1 };
        env.storage().persistent().set(&key, &version);
        token::Client::new(&env, &asset).transfer(&payer, &vendor, &amount);
        version
    }
}

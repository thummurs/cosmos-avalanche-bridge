use cosmwasm_schema::cw_serde;
use cosmwasm_std::Addr;
use cw_storage_plus::{Item, Map};

/// Receiver configuration: the trusted light client address and the denom released on delivery.
#[cw_serde]
pub struct Config {
    pub avalanche_lc: Addr,
    pub token_denom: String,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const DELIVERED: Map<u64, bool> = Map::new("delivered");
pub const DELIVERED_COUNT: Item<u64> = Item::new("delivered_count");
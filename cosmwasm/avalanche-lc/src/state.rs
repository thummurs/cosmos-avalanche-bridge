use cosmwasm_schema::cw_serde;
use cw_storage_plus::{Item, Map};

/// An Avalanche validator identified by its Ethereum-style address with an associated stake weight.
#[cw_serde]
pub struct Validator {
    pub address: String,
    pub stake: u64,
}

/// Client configuration: validator set, cached total stake, trusting period in seconds, and freeze flag.
#[cw_serde]
pub struct Config {
    pub validators: Vec<Validator>,
    pub total_stake: u64,
    pub trusting_period: u64,
    pub frozen: bool,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const LATEST_HEIGHT: Item<u64> = Item::new("latest_height");
pub const BLOCK_HASHES: Map<u64, String> = Map::new("block_hashes");
pub const LAST_TIMESTAMP: Item<u64> = Item::new("last_timestamp");
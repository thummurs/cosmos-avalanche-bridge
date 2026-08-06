use crate::state::Validator;
use cosmwasm_schema::{cw_serde, QueryResponses};

/// A single Avalanche validator's commit signature over a block header.
#[cw_serde]
pub struct Signature {
    pub validator_addr: String,
    pub signature: String,
}

/// Initial trusted state: genesis block, validator set, and trusting period in seconds.
#[cw_serde]
pub struct InstantiateMsg {
    pub initial_height: u64,
    pub initial_hash: String,
    pub initial_timestamp: u64,
    pub validators: Vec<Validator>,
    pub trusting_period: u64,
}

/// Header submission and emergency freeze actions.
#[cw_serde]
pub enum ExecuteMsg {
    SubmitHeader {
        height: u64,
        block_hash: String,
        timestamp: u64,
        signatures: Vec<Signature>,
    },
    Freeze {},
}

/// Read-only client queries.
#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(HasVerifiedHeightResponse)]
    HasVerifiedHeight { height: u64 },
    #[returns(BlockHashResponse)]
    GetBlockHash { height: u64 },
    #[returns(LatestHeightResponse)]
    LatestHeight {},
    #[returns(IsFrozenResponse)]
    IsFrozen {},
}

#[cw_serde]
pub struct HasVerifiedHeightResponse {
    pub verified: bool,
}

#[cw_serde]
pub struct BlockHashResponse {
    pub hash: String,
}

#[cw_serde]
pub struct LatestHeightResponse {
    pub height: u64,
}

#[cw_serde]
pub struct IsFrozenResponse {
    pub frozen: bool,
}
use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

/// Wires the receiver to the Avalanche light client address and the denom it releases.
#[cw_serde]
pub struct InstantiateMsg {
    pub avalanche_lc_address: String,
    pub token_denom: String,
}

/// Inbound packet delivery from Avalanche.
#[cw_serde]
pub enum ExecuteMsg {
    ReceivePacket {
        sequence: u64,
        avax_sender: String,
        cosmos_recipient: String,
        amount: Uint128,
        proof_height: u64,
    },
}

/// Read-only delivery-status queries.
#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(IsDeliveredResponse)]
    IsDelivered { sequence: u64 },
    #[returns(DeliveredCountResponse)]
    DeliveredCount {},
}

#[cw_serde]
pub struct IsDeliveredResponse {
    pub delivered: bool,
}

#[cw_serde]
pub struct DeliveredCountResponse {
    pub count: u64,
}

/// Local mirror of the AvalancheLC query used for the cross-contract verification call.
#[cw_serde]
pub enum AvalancheLcQuery {
    HasVerifiedHeight { height: u64 },
}

/// Local mirror of the AvalancheLC response shape.
#[cw_serde]
pub struct HasVerifiedHeightResponse {
    pub verified: bool,
}
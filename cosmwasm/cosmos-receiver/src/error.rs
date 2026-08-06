use cosmwasm_std::StdError;
use thiserror::Error;

/// All error variants the Cosmos receiver can return.
#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("proof height {height} not verified by light client")]
    HeightNotVerified { height: u64 },

    #[error("packet sequence {sequence} already delivered")]
    AlreadyDelivered { sequence: u64 },

    #[error("amount must be greater than zero")]
    InvalidAmount {},
}
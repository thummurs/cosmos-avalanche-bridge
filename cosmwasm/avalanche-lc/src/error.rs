use cosmwasm_std::StdError;
use thiserror::Error;

/// All error variants the Avalanche light client can return.
#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("client is frozen")]
    Frozen {},

    #[error("stale height: {height} is not greater than latest verified {latest}")]
    StaleHeight { height: u64, latest: u64 },

    #[error("header timestamp {timestamp} is too far in the future (now {now})")]
    HeaderFromFuture { timestamp: u64, now: u64 },

    #[error("trusting period expired: now {now} exceeds last {last} plus period {period}")]
    TrustingPeriodExpired { now: u64, last: u64, period: u64 },

    #[error("insufficient signed stake: {signed} signed of {total} total, need more than two thirds")]
    InsufficientStake { signed: u64, total: u64 },

    #[error("invalid block hash encoding, expected 32-byte hex string")]
    InvalidBlockHash {},

    #[error("signature recovery failed for a submitted commit signature")]
    RecoveryFailed {},
}
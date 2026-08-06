pub mod error;
pub mod msg;
pub mod state;

use cosmwasm_std::{
    entry_point, to_json_binary, Api, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdError,
    StdResult,
};
use tiny_keccak::{Hasher, Keccak};

use crate::error::ContractError;
use crate::msg::{
    BlockHashResponse, ExecuteMsg, HasVerifiedHeightResponse, InstantiateMsg, IsFrozenResponse,
    LatestHeightResponse, QueryMsg, Signature,
};
use crate::state::{Config, BLOCK_HASHES, CONFIG, LAST_TIMESTAMP, LATEST_HEIGHT};

/// The chain id committed into the signing digest for Avalanche headers.
const AVAX_CHAIN_ID: &str = "fuji";

/// Stores the genesis trusted state and validator set after validating addresses and the initial hash.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    let mut total: u64 = 0;
    for v in &msg.validators {
        let b = decode_hex(&v.address)
            .map_err(|_| StdError::generic_err("invalid validator address"))?;
        if b.len() != 20 {
            return Err(StdError::generic_err("validator address must be 20 bytes").into());
        }
        total = total
            .checked_add(v.stake)
            .ok_or_else(|| StdError::generic_err("total stake overflow"))?;
    }
    let ih = decode_hex(&msg.initial_hash).map_err(|_| ContractError::InvalidBlockHash {})?;
    if ih.len() != 32 {
        return Err(ContractError::InvalidBlockHash {});
    }
    CONFIG.save(
        deps.storage,
        &Config {
            validators: msg.validators,
            total_stake: total,
            trusting_period: msg.trusting_period,
            frozen: false,
        },
    )?;
    LATEST_HEIGHT.save(deps.storage, &msg.initial_height)?;
    BLOCK_HASHES.save(deps.storage, msg.initial_height, &msg.initial_hash)?;
    LAST_TIMESTAMP.save(deps.storage, &msg.initial_timestamp)?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("initial_height", msg.initial_height.to_string())
        .add_attribute("total_stake", total.to_string()))
}

/// Dispatches header submissions and freeze requests.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    env: Env,
    _info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::SubmitHeader {
            height,
            block_hash,
            timestamp,
            signatures,
        } => execute_submit_header(deps, env, height, block_hash, timestamp, signatures),
        ExecuteMsg::Freeze {} => execute_freeze(deps),
    }
}

/// Verifies a quorum of validator signatures over a new Avalanche header and advances the client.
fn execute_submit_header(
    deps: DepsMut,
    env: Env,
    height: u64,
    block_hash: String,
    timestamp: u64,
    signatures: Vec<Signature>,
) -> Result<Response, ContractError> {
    let config = CONFIG.load(deps.storage)?;
    if config.frozen {
        return Err(ContractError::Frozen {});
    }
    let latest = LATEST_HEIGHT.load(deps.storage)?;
    if height <= latest {
        return Err(ContractError::StaleHeight { height, latest });
    }
    let now = env.block.time.seconds();
    if timestamp > now.saturating_add(60) {
        return Err(ContractError::HeaderFromFuture { timestamp, now });
    }
    let last_ts = LAST_TIMESTAMP.load(deps.storage)?;
    if now > last_ts.saturating_add(config.trusting_period) {
        return Err(ContractError::TrustingPeriodExpired {
            now,
            last: last_ts,
            period: config.trusting_period,
        });
    }

    let bh = decode_hex(&block_hash).map_err(|_| ContractError::InvalidBlockHash {})?;
    if bh.len() != 32 {
        return Err(ContractError::InvalidBlockHash {});
    }
    let mut bh32 = [0u8; 32];
    bh32.copy_from_slice(&bh);

    let digest = keccak256(&encode_sign_bytes(AVAX_CHAIN_ID, height, timestamp, &bh32));

    let mut signers: Vec<[u8; 20]> = Vec::with_capacity(signatures.len());
    for s in &signatures {
        signers.push(recover_eth_address(deps.api, &digest, &s.signature)?);
    }

    let mut signed_stake: u64 = 0;
    for val in &config.validators {
        let vb = decode_hex(&val.address)
            .map_err(|_| StdError::generic_err("invalid stored validator address"))?;
        if vb.len() != 20 {
            continue;
        }
        let mut va = [0u8; 20];
        va.copy_from_slice(&vb);
        if signers.iter().any(|x| *x == va) {
            signed_stake = signed_stake.saturating_add(val.stake);
        }
    }

    if (signed_stake as u128) * 3 <= (config.total_stake as u128) * 2 {
        return Err(ContractError::InsufficientStake {
            signed: signed_stake,
            total: config.total_stake,
        });
    }

    BLOCK_HASHES.save(deps.storage, height, &block_hash)?;
    LATEST_HEIGHT.save(deps.storage, &height)?;
    LAST_TIMESTAMP.save(deps.storage, &timestamp)?;
    Ok(Response::new()
        .add_attribute("action", "submit_header")
        .add_attribute("height", height.to_string())
        .add_attribute("signed_stake", signed_stake.to_string()))
}

/// Permanently freezes the client to halt all further header acceptance.
fn execute_freeze(deps: DepsMut) -> Result<Response, ContractError> {
    let mut config = CONFIG.load(deps.storage)?;
    config.frozen = true;
    CONFIG.save(deps.storage, &config)?;
    Ok(Response::new().add_attribute("action", "freeze"))
}

/// Answers read-only queries about verified heights, block hashes, latest height, and freeze status.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::HasVerifiedHeight { height } => to_json_binary(&HasVerifiedHeightResponse {
            verified: BLOCK_HASHES.has(deps.storage, height),
        }),
        QueryMsg::GetBlockHash { height } => to_json_binary(&BlockHashResponse {
            hash: BLOCK_HASHES
                .may_load(deps.storage, height)?
                .unwrap_or_default(),
        }),
        QueryMsg::LatestHeight {} => to_json_binary(&LatestHeightResponse {
            height: LATEST_HEIGHT.load(deps.storage)?,
        }),
        QueryMsg::IsFrozen {} => to_json_binary(&IsFrozenResponse {
            frozen: CONFIG.load(deps.storage)?.frozen,
        }),
    }
}

/// Computes the keccak256 digest of a byte slice.
fn keccak256(data: &[u8]) -> [u8; 32] {
    let mut hasher = Keccak::v256();
    hasher.update(data);
    let mut output = [0u8; 32];
    hasher.finalize(&mut output);
    output
}

/// Reproduces Solidity abi.encode(string,uint64,uint64,bytes32) for the header signing digest.
fn encode_sign_bytes(chain_id: &str, height: u64, timestamp: u64, block_hash: &[u8; 32]) -> Vec<u8> {
    let mut out: Vec<u8> = Vec::with_capacity(192);
    let mut word = [0u8; 32];

    word = [0u8; 32];
    word[24..32].copy_from_slice(&128u64.to_be_bytes());
    out.extend_from_slice(&word);

    word = [0u8; 32];
    word[24..32].copy_from_slice(&height.to_be_bytes());
    out.extend_from_slice(&word);

    word = [0u8; 32];
    word[24..32].copy_from_slice(&timestamp.to_be_bytes());
    out.extend_from_slice(&word);

    out.extend_from_slice(block_hash);

    let bytes = chain_id.as_bytes();
    word = [0u8; 32];
    word[24..32].copy_from_slice(&(bytes.len() as u64).to_be_bytes());
    out.extend_from_slice(&word);

    let mut data = bytes.to_vec();
    while data.len() % 32 != 0 {
        data.push(0);
    }
    out.extend_from_slice(&data);
    out
}

/// Recovers the 20-byte Ethereum address that produced a 65-byte (r,s,v) signature over a digest.
fn recover_eth_address(
    api: &dyn Api,
    digest: &[u8; 32],
    sig_hex: &str,
) -> Result<[u8; 20], ContractError> {
    let sig = decode_hex(sig_hex).map_err(|_| ContractError::RecoveryFailed {})?;
    if sig.len() != 65 {
        return Err(ContractError::RecoveryFailed {});
    }
    let mut rec_id = sig[64];
    if rec_id >= 27 {
        rec_id -= 27;
    }
    if rec_id != 0 && rec_id != 1 {
        return Err(ContractError::RecoveryFailed {});
    }
    let pubkey = api
        .secp256k1_recover_pubkey(digest, &sig[0..64], rec_id)
        .map_err(|_| ContractError::RecoveryFailed {})?;
    if pubkey.len() != 65 {
        return Err(ContractError::RecoveryFailed {});
    }
    let hash = keccak256(&pubkey[1..]);
    let mut addr = [0u8; 20];
    addr.copy_from_slice(&hash[12..32]);
    Ok(addr)
}

/// Decodes a hex string, tolerating an optional 0x prefix.
fn decode_hex(s: &str) -> Result<Vec<u8>, hex::FromHexError> {
    let trimmed = s.strip_prefix("0x").or_else(|| s.strip_prefix("0X")).unwrap_or(s);
    hex::decode(trimmed)
}
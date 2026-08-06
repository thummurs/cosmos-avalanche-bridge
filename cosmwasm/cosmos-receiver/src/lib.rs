pub mod error;
pub mod msg;
pub mod state;

use cosmwasm_std::{
    entry_point, to_json_binary, BankMsg, Binary, Coin, Deps, DepsMut, Env, MessageInfo, Response,
    StdResult, Uint128,
};

use crate::error::ContractError;
use crate::msg::{
    AvalancheLcQuery, DeliveredCountResponse, ExecuteMsg, HasVerifiedHeightResponse,
    InstantiateMsg, IsDeliveredResponse, QueryMsg,
};
use crate::state::{Config, CONFIG, DELIVERED, DELIVERED_COUNT};

/// Validates and stores the light client address and release denom, zeroing the delivery counter.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    let lc = deps.api.addr_validate(&msg.avalanche_lc_address)?;
    CONFIG.save(
        deps.storage,
        &Config {
            avalanche_lc: lc,
            token_denom: msg.token_denom,
        },
    )?;
    DELIVERED_COUNT.save(deps.storage, &0u64)?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("avalanche_lc", msg.avalanche_lc_address))
}

/// Dispatches inbound packet deliveries.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::ReceivePacket {
            sequence,
            avax_sender,
            cosmos_recipient,
            amount,
            proof_height,
        } => execute_receive_packet(
            deps,
            sequence,
            avax_sender,
            cosmos_recipient,
            amount,
            proof_height,
        ),
    }
}

/// Releases the underlying denom to the recipient after confirming the proof height is light-client-verified and the packet is unseen.
fn execute_receive_packet(
    deps: DepsMut,
    sequence: u64,
    avax_sender: String,
    cosmos_recipient: String,
    amount: Uint128,
    proof_height: u64,
) -> Result<Response, ContractError> {
    let config = CONFIG.load(deps.storage)?;

    let verified: HasVerifiedHeightResponse = deps.querier.query_wasm_smart(
        config.avalanche_lc.clone(),
        &AvalancheLcQuery::HasVerifiedHeight {
            height: proof_height,
        },
    )?;
    if !verified.verified {
        return Err(ContractError::HeightNotVerified {
            height: proof_height,
        });
    }

    if DELIVERED.may_load(deps.storage, sequence)?.unwrap_or(false) {
        return Err(ContractError::AlreadyDelivered { sequence });
    }
    if amount.is_zero() {
        return Err(ContractError::InvalidAmount {});
    }

    let recipient = deps.api.addr_validate(&cosmos_recipient)?;

    DELIVERED.save(deps.storage, sequence, &true)?;
    let count = DELIVERED_COUNT.load(deps.storage)?.saturating_add(1);
    DELIVERED_COUNT.save(deps.storage, &count)?;

    let send = BankMsg::Send {
        to_address: recipient.to_string(),
        amount: vec![Coin {
            denom: config.token_denom.clone(),
            amount,
        }],
    };

    Ok(Response::new()
        .add_message(send)
        .add_attribute("action", "receive_packet")
        .add_attribute("sequence", sequence.to_string())
        .add_attribute("avax_sender", avax_sender)
        .add_attribute("recipient", recipient.to_string())
        .add_attribute("amount", amount.to_string()))
}

/// Answers delivery-status and delivery-count queries.
#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::IsDelivered { sequence } => to_json_binary(&IsDeliveredResponse {
            delivered: DELIVERED.may_load(deps.storage, sequence)?.unwrap_or(false),
        }),
        QueryMsg::DeliveredCount {} => to_json_binary(&DeliveredCountResponse {
            count: DELIVERED_COUNT.load(deps.storage)?,
        }),
    }
}
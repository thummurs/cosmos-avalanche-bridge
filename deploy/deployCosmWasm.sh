#!/usr/bin/env bash
set -euo pipefail

# --- configuration ---
CHAIN_ID="mychain"
NODE="tcp://localhost:26657"
KEYRING="test"
FROM="alice"
BIN="${WASMD:-wasmd}"
HOME_DIR="${WASMD_HOME:-$HOME/.mychain}"
ROOT="$HOME/ibc-bridge"
AVAX_LC_DIR="$ROOT/cosmwasm/avalanche-lc"
RECEIVER_DIR="$ROOT/cosmwasm/cosmos-receiver"
AVAX_LC_WASM="$AVAX_LC_DIR/target/wasm32-unknown-unknown/release/avalanche_lc.wasm"
RECEIVER_WASM="$RECEIVER_DIR/target/wasm32-unknown-unknown/release/cosmos_receiver.wasm"
OUT="$ROOT/deploy/cosmos_addresses.json"
# Pre-fund disabled — bridge starts with empty escrow
TXFLAGS="--chain-id $CHAIN_ID --keyring-backend $KEYRING --home $HOME_DIR --node $NODE --gas auto --gas-adjustment 1.4 --gas-prices 0.025stake -y -o json"

# --- 1. build both contracts ---
echo ">> building avalanche-lc"
( cd "$AVAX_LC_DIR" && RUSTFLAGS='-C link-arg=-s -C target-feature=-bulk-memory' cargo build --release --target wasm32-unknown-unknown )
echo ">> building cosmos-receiver"
( cd "$RECEIVER_DIR" && RUSTFLAGS='-C link-arg=-s -C target-feature=-bulk-memory' cargo build --release --target wasm32-unknown-unknown )

# --- 2. store avalanche-lc ---
echo ">> storing avalanche-lc"
"$BIN" tx wasm store "$AVAX_LC_WASM" --from "$FROM" $TXFLAGS >/dev/null
sleep 6
CODE_AVAX=$("$BIN" query wasm list-code --node "$NODE" -o json | jq -r '.code_infos[-1].code_id')
echo "   avalanche-lc code_id=$CODE_AVAX"

# --- 3. store cosmos-receiver ---
echo ">> storing cosmos-receiver"
"$BIN" tx wasm store "$RECEIVER_WASM" --from "$FROM" $TXFLAGS >/dev/null
sleep 6
CODE_RECV=$("$BIN" query wasm list-code --node "$NODE" -o json | jq -r '.code_infos[-1].code_id')
echo "   cosmos-receiver code_id=$CODE_RECV"

# --- 4. instantiate avalanche-lc ---
NOW=$(date +%s)
INIT_AVAX=$(cat <<JSON
{
  "initial_height": 1,
  "initial_hash": "0000000000000000000000000000000000000000000000000000000000000000",
  "initial_timestamp": $NOW,
  "validators": [
    {"address":"0x70997970C51812dc3A010C7d01b50e0d17dc79C8","stake":40},
    {"address":"0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC","stake":35},
    {"address":"0x90F79bf6EB2c4f870365E785982E1f101E93b906","stake":25}
  ],
  "trusting_period": 1209600
}
JSON
)
echo ">> instantiating avalanche-lc"
"$BIN" tx wasm instantiate "$CODE_AVAX" "$INIT_AVAX" --label "avalanche-lc" --no-admin --from "$FROM" $TXFLAGS >/dev/null
sleep 6
AVAX_LC_ADDR=$("$BIN" query wasm list-contract-by-code "$CODE_AVAX" --node "$NODE" -o json | jq -r '.contracts[-1]')
echo "   avalanche-lc address=$AVAX_LC_ADDR"

# --- 5. instantiate cosmos-receiver ---
INIT_RECV=$(cat <<JSON
{
  "avalanche_lc_address": "$AVAX_LC_ADDR",
  "token_denom": "uatom"
}
JSON
)
echo ">> instantiating cosmos-receiver"
"$BIN" tx wasm instantiate "$CODE_RECV" "$INIT_RECV" --label "cosmos-receiver" --no-admin --from "$FROM" $TXFLAGS >/dev/null
sleep 6
RECV_ADDR=$("$BIN" query wasm list-contract-by-code "$CODE_RECV" --node "$NODE" -o json | jq -r '.contracts[-1]')
echo "   cosmos-receiver address=$RECV_ADDR"

# --- 6. write addresses to output file ---
cat > "$OUT" <<JSON
{
  "chainId": "$CHAIN_ID",
  "avalanche_lc_code_id": $CODE_AVAX,
  "cosmos_receiver_code_id": $CODE_RECV,
  "AvalancheLC": "$AVAX_LC_ADDR",
  "CosmosReceiver": "$RECV_ADDR",
  "token_denom": "uatom"
}
JSON

echo ">> wrote $OUT"
echo ">> ESCROW = CosmosReceiver = $RECV_ADDR"
echo ">> set in config.ts: AVALANCHE_LC=$AVAX_LC_ADDR  RECEIVER=$RECV_ADDR"

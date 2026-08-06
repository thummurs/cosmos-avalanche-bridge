#!/usr/bin/env bash
set -euo pipefail

CHAIN_ID="mychain"
HOME_DIR="$HOME/.mychain"
KEYRING="test"
DENOM="stake"

rm -rf "$HOME_DIR"

wasmd init validator --chain-id "$CHAIN_ID" --home "$HOME_DIR" --default-denom "$DENOM"

ALICE_MN="will faculty piano wire cabin oak father surprise tongue phrase multiply glass liberty pride giraffe wine inherit visual essence siren picnic save huge vessel"
BOB_MN="bulk awake jar coin engine board dolphin engine major virtual number oval return wrap account already jewel lunar laptop rather tourist tilt pudding coffee"
CHARLIE_MN="notice oak worry limit wrap speak medal online prefer cluster roof addict wrist behave treat actual wasp year salad speed social layer crew genius"

echo "$ALICE_MN"   | wasmd keys add alice   --keyring-backend "$KEYRING" --home "$HOME_DIR" --recover
echo "$BOB_MN"     | wasmd keys add bob     --keyring-backend "$KEYRING" --home "$HOME_DIR" --recover
echo "$CHARLIE_MN" | wasmd keys add charlie --keyring-backend "$KEYRING" --home "$HOME_DIR" --recover
wasmd keys add validator --keyring-backend "$KEYRING" --home "$HOME_DIR"

ALICE=$(  wasmd keys show alice     -a --keyring-backend "$KEYRING" --home "$HOME_DIR")
BOB=$(    wasmd keys show bob       -a --keyring-backend "$KEYRING" --home "$HOME_DIR")
CHARLIE=$(wasmd keys show charlie   -a --keyring-backend "$KEYRING" --home "$HOME_DIR")
VAL=$(    wasmd keys show validator -a --keyring-backend "$KEYRING" --home "$HOME_DIR")

echo "alice=$ALICE"
echo "bob=$BOB"
echo "charlie=$CHARLIE"
echo "validator=$VAL"

wasmd genesis add-genesis-account "$ALICE"   1000000000uatom,1000000000stake --home "$HOME_DIR"
wasmd genesis add-genesis-account "$BOB"     1000000000uatom,1000000000stake --home "$HOME_DIR"
wasmd genesis add-genesis-account "$CHARLIE" 1000000000uatom,1000000000stake --home "$HOME_DIR"
wasmd genesis add-genesis-account "$VAL"     1000000000stake                 --home "$HOME_DIR"

wasmd genesis gentx validator 500000000stake \
  --keyring-backend "$KEYRING" --chain-id "$CHAIN_ID" --home "$HOME_DIR"
wasmd genesis collect-gentxs --home "$HOME_DIR"

CONFIG="$HOME_DIR/config/config.toml"
APPCFG="$HOME_DIR/config/app.toml"
sed -i '' 's|^laddr = "tcp://127.0.0.1:26657"|laddr = "tcp://0.0.0.0:26657"|' "$CONFIG" || true
sed -i '' 's|^cors_allowed_origins = \[\]|cors_allowed_origins = ["*"]|' "$CONFIG" || true
sed -i '' 's|^minimum-gas-prices = ""|minimum-gas-prices = "0.025stake"|' "$APPCFG" || true

echo
echo "init complete. start the chain with:  wasmd start --home $HOME_DIR"

// All addresses and configuration for the bridge UI backend.
// Kept in sync with relayer/config.ts for chain-side operations.
const addresses = require("../../deploy/loadAddresses");

module.exports = {
  // RPC endpoints
  FUJI_RPC:
    process.env.FUJI_RPC || "https://api.avax-test.network/ext/bc/C/rpc",
  COSMOS_RPC: process.env.COSMOS_RPC || "http://localhost:26657",

  // Fuji contract addresses (read from deploy/addresses.json)
  TENDERMINT_LC: addresses.TENDERMINT_LC,
  IBC_TOKEN: addresses.IBC_TOKEN,
  BRIDGE: addresses.BRIDGE,

  // Cosmos contract addresses (read from deploy/cosmos_addresses.json)
  AVALANCHE_LC: addresses.AVALANCHE_LC,
  RECEIVER: addresses.RECEIVER,

  // ---------------------------------------------------------------------------
  // Cosmos-side users (Alice, Bob, Charlie).
  //
  // The mnemonics below are TESTNET DEV MNEMONICS used only on the local wasmd
  // chain spun up by scripts/initWasmd.sh. The addresses derived from these
  // mnemonics only exist on that local chain and have no value on any
  // production Cosmos network. They are safe to publish, following the same
  // convention as Anvil's public dev keys (used for the Avalanche users below).
  //
  // For real deployments, set BIP-39 mnemonics via environment variables and
  // never commit them to source control.
  // ---------------------------------------------------------------------------
  COSMOS_USERS: {
    alice: {
      address: "cosmos1ytjherx4re7342gvptu4cfuf9j6gw5gl665g88",
      mnemonic:
        "will faculty piano wire cabin oak father surprise tongue phrase multiply glass liberty pride giraffe wine inherit visual essence siren picnic save huge vessel",
    },
    bob: {
      address: "cosmos1mnmetjxgujanxdd5hc6zxe6dy9uj70nmrg6s0c",
      mnemonic:
        "bulk awake jar coin engine board dolphin engine major virtual number oval return wrap account already jewel lunar laptop rather tourist tilt pudding coffee",
    },
    charlie: {
      address: "cosmos1cyyzpxplxdzkeea7kwsydadg87357qnalx9dqz",
      mnemonic:
        "notice oak worry limit wrap speak medal online prefer cluster roof addict wrist behave treat actual wasp year salad speed social layer crew genius",
    },
  },

  // ---------------------------------------------------------------------------
  // Avalanche-side users (Ryan, Sarah, Tom).
  //
  // The private keys below are Anvil's public dev keys, published as part of
  // Foundry's test tooling and reused across every Ethereum development
  // environment. They are safe to publish and have no value beyond testnet.
  // ---------------------------------------------------------------------------
  AVAX_USERS: {
    ryan: {
      address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
      privateKey:
        "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    },
    sarah: {
      address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
      privateKey:
        "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
    },
    tom: {
      address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
      privateKey:
        "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
    },
  },

  // Auto-funding config: if an Avax user's AVAX balance falls below this, top them up
  AVAX_MIN_GAS_BALANCE: "10000000000000000", // 0.01 AVAX
  AVAX_TOPUP_AMOUNT: "50000000000000000", // 0.05 AVAX

  // Server + polling
  PORT: process.env.PORT || 4000,
  POLL_INTERVAL_MS: 3000,
};

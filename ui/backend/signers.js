const { ethers } = require("ethers");
const { DirectSecp256k1HdWallet } = require("@cosmjs/proto-signing");
const { SigningStargateClient, GasPrice } = require("@cosmjs/stargate");
const cfg = require("./config");

const FUJI_KEY = process.env.FUJI_KEY;

// Cached clients — one per user, built lazily on first use
const cosmosClientCache = {};
const evmSignerCache = {};
let deployerSignerCache = null;

// Get a signing StargateClient for a named Cosmos user (alice/bob/charlie)
async function getCosmosSigner(userName) {
  if (!cfg.COSMOS_USERS[userName]) {
    throw new Error(`Unknown Cosmos user: ${userName}`);
  }
  if (!cosmosClientCache[userName]) {
    const wallet = await DirectSecp256k1HdWallet.fromMnemonic(
      cfg.COSMOS_USERS[userName].mnemonic,
      { prefix: "cosmos" },
    );
    cosmosClientCache[userName] = await SigningStargateClient.connectWithSigner(
      cfg.COSMOS_RPC,
      wallet,
      { gasPrice: GasPrice.fromString("0.025stake") },
    );
  }
  return cosmosClientCache[userName];
}

// Get an ethers Wallet for a named Avalanche user (ryan/sarah/tom)
function getEvmSigner(userName) {
  if (!cfg.AVAX_USERS[userName]) {
    throw new Error(`Unknown Avalanche user: ${userName}`);
  }
  if (!evmSignerCache[userName]) {
    const provider = new ethers.JsonRpcProvider(cfg.FUJI_RPC);
    evmSignerCache[userName] = new ethers.Wallet(
      cfg.AVAX_USERS[userName].privateKey,
      provider,
    );
  }
  return evmSignerCache[userName];
}

// Get the deployer signer (used for auto-funding Avax users with gas)
function getDeployerSigner() {
  if (!deployerSignerCache) {
    if (!FUJI_KEY) {
      throw new Error("FUJI_KEY environment variable not set");
    }
    const provider = new ethers.JsonRpcProvider(cfg.FUJI_RPC);
    deployerSignerCache = new ethers.Wallet(FUJI_KEY, provider);
  }
  return deployerSignerCache;
}

// Look up an address from a friendly name (case-insensitive)
function resolveCosmosAddress(nameOrAddress) {
  if (
    typeof nameOrAddress === "string" &&
    nameOrAddress.startsWith("cosmos1")
  ) {
    return nameOrAddress;
  }
  const user = cfg.COSMOS_USERS[nameOrAddress?.toLowerCase()];
  if (!user) throw new Error(`Unknown Cosmos name/address: ${nameOrAddress}`);
  return user.address;
}

function resolveAvaxAddress(nameOrAddress) {
  if (
    typeof nameOrAddress === "string" &&
    nameOrAddress.startsWith("0x") &&
    nameOrAddress.length === 42
  ) {
    return nameOrAddress;
  }
  const user = cfg.AVAX_USERS[nameOrAddress?.toLowerCase()];
  if (!user)
    throw new Error(`Unknown Avalanche name/address: ${nameOrAddress}`);
  return user.address;
}

module.exports = {
  getCosmosSigner,
  getEvmSigner,
  getDeployerSigner,
  resolveCosmosAddress,
  resolveAvaxAddress,
};

const { ethers } = require("ethers");
const { StargateClient } = require("@cosmjs/stargate");
const { CosmWasmClient } = require("@cosmjs/cosmwasm-stargate");
const cfg = require("./config");

const IBC_TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function totalSupply() view returns (uint256)",
];
const BRIDGE_ABI = [
  "function deliveredCount() view returns (uint64)",
  "function outgoingSeq() view returns (uint64)",
];
const TENDERMINT_LC_ABI = [
  "function clientState() view returns (string, uint64, uint256, bool)",
];

let evmProvider = null;
let cosmosClient = null;
let cosmwasmClient = null;

async function getEvmProvider() {
  if (!evmProvider) evmProvider = new ethers.JsonRpcProvider(cfg.FUJI_RPC);
  return evmProvider;
}
async function getCosmosClient() {
  if (!cosmosClient)
    cosmosClient = await StargateClient.connect(cfg.COSMOS_RPC);
  return cosmosClient;
}
async function getCosmwasmClient() {
  if (!cosmwasmClient)
    cosmwasmClient = await CosmWasmClient.connect(cfg.COSMOS_RPC);
  return cosmwasmClient;
}

// --- Cosmos queries ---
async function getCosmosBalance(address, denom = "uatom") {
  const client = await getCosmosClient();
  const balance = await client.getBalance(address, denom);
  return balance.amount;
}
async function getAvalancheLcHeight() {
  const client = await getCosmwasmClient();
  const result = await client.queryContractSmart(cfg.AVALANCHE_LC, {
    latest_height: {},
  });
  return Number(result.height);
}
async function getAvalancheLcFrozen() {
  const client = await getCosmwasmClient();
  const result = await client.queryContractSmart(cfg.AVALANCHE_LC, {
    is_frozen: {},
  });
  return result.frozen;
}
async function getReceiverDeliveredCount() {
  const client = await getCosmwasmClient();
  const result = await client.queryContractSmart(cfg.RECEIVER, {
    delivered_count: {},
  });
  return Number(result.count);
}
async function getCosmosHeight() {
  const client = await getCosmosClient();
  return await client.getHeight();
}

// --- Fuji queries ---
async function getIbcTokenBalance(address) {
  const provider = await getEvmProvider();
  const token = new ethers.Contract(cfg.IBC_TOKEN, IBC_TOKEN_ABI, provider);
  return (await token.balanceOf(address)).toString();
}
async function getIbcTokenTotalSupply() {
  const provider = await getEvmProvider();
  const token = new ethers.Contract(cfg.IBC_TOKEN, IBC_TOKEN_ABI, provider);
  return (await token.totalSupply()).toString();
}
async function getBridgeCounters() {
  const provider = await getEvmProvider();
  const bridge = new ethers.Contract(cfg.BRIDGE, BRIDGE_ABI, provider);
  const [deliveredCount, outgoingSeq] = await Promise.all([
    bridge.deliveredCount(),
    bridge.outgoingSeq(),
  ]);
  return {
    deliveredCount: Number(deliveredCount),
    outgoingSeq: Number(outgoingSeq),
  };
}
async function getTendermintLcState() {
  const provider = await getEvmProvider();
  const lc = new ethers.Contract(
    cfg.TENDERMINT_LC,
    TENDERMINT_LC_ABI,
    provider,
  );
  const [chainId, latestHeight, trustingPeriod, frozen] =
    await lc.clientState();
  return {
    chainId,
    latestHeight: Number(latestHeight),
    trustingPeriod: trustingPeriod.toString(),
    frozen,
  };
}
async function getFujiHeight() {
  const provider = await getEvmProvider();
  return await provider.getBlockNumber();
}
async function getEvmNativeBalance(address) {
  const provider = await getEvmProvider();
  return (await provider.getBalance(address)).toString();
}

module.exports = {
  getCosmosBalance,
  getAvalancheLcHeight,
  getAvalancheLcFrozen,
  getReceiverDeliveredCount,
  getCosmosHeight,
  getIbcTokenBalance,
  getIbcTokenTotalSupply,
  getBridgeCounters,
  getTendermintLcState,
  getFujiHeight,
  getEvmNativeBalance,
};

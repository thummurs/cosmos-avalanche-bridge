const chains = require("./chains");
const cfg = require("./config");

let cachedState = null;
let lastFetch = 0;
let fetchInFlight = null;

async function fetchAllState() {
  const safeGet = async (fn) => {
    try {
      return await fn();
    } catch (err) {
      console.error(`Query failed: ${err.message}`);
      return null;
    }
  };

  // Query all Cosmos user balances in parallel
  const cosmosUsers = Object.keys(cfg.COSMOS_USERS);
  const cosmosBalancePromises = cosmosUsers.map((name) =>
    safeGet(() => chains.getCosmosBalance(cfg.COSMOS_USERS[name].address)),
  );

  // Query all Avalanche user balances in parallel
  const avaxUsers = Object.keys(cfg.AVAX_USERS);
  const avaxBalancePromises = avaxUsers.map((name) =>
    safeGet(() => chains.getIbcTokenBalance(cfg.AVAX_USERS[name].address)),
  );
  const avaxGasBalancePromises = avaxUsers.map((name) =>
    safeGet(() => chains.getEvmNativeBalance(cfg.AVAX_USERS[name].address)),
  );

  const [
    cosmosBalances,
    escrowUatom,
    cosmosHeight,
    avalancheLcHeight,
    avalancheLcFrozen,
    receiverDelivered,
    avaxIbcBalances,
    avaxGasBalances,
    ibcAtomSupply,
    bridgeCounters,
    tendermintLcState,
    fujiHeight,
  ] = await Promise.all([
    Promise.all(cosmosBalancePromises),
    safeGet(() => chains.getCosmosBalance(cfg.RECEIVER)),
    safeGet(() => chains.getCosmosHeight()),
    safeGet(() => chains.getAvalancheLcHeight()),
    safeGet(() => chains.getAvalancheLcFrozen()),
    safeGet(() => chains.getReceiverDeliveredCount()),
    Promise.all(avaxBalancePromises),
    Promise.all(avaxGasBalancePromises),
    safeGet(() => chains.getIbcTokenTotalSupply()),
    safeGet(() => chains.getBridgeCounters()),
    safeGet(() => chains.getTendermintLcState()),
    safeGet(() => chains.getFujiHeight()),
  ]);

  const cosmosUserState = {};
  cosmosUsers.forEach((name, i) => {
    cosmosUserState[name] = {
      name,
      address: cfg.COSMOS_USERS[name].address,
      uatom: cosmosBalances[i],
    };
  });

  const avaxUserState = {};
  avaxUsers.forEach((name, i) => {
    avaxUserState[name] = {
      name,
      address: cfg.AVAX_USERS[name].address,
      ibcAtom: avaxIbcBalances[i],
      avaxGas: avaxGasBalances[i],
    };
  });

  const escrow = escrowUatom ? BigInt(escrowUatom) : 0n;
  const supply = ibcAtomSupply ? BigInt(ibcAtomSupply) : 0n;
  const invariantHolds = escrow === supply;

  return {
    timestamp: Date.now(),
    cosmos: {
      chainId: "mychain",
      height: cosmosHeight,
      users: cosmosUserState,
      escrow: {
        address: cfg.RECEIVER,
        uatom: escrowUatom || "0",
      },
      avalancheLc: {
        address: cfg.AVALANCHE_LC,
        latestHeight: avalancheLcHeight,
        frozen: avalancheLcFrozen,
      },
      receiver: {
        address: cfg.RECEIVER,
        deliveredCount: receiverDelivered,
      },
    },
    fuji: {
      chainId: "fuji",
      height: fujiHeight,
      users: avaxUserState,
      ibcToken: {
        address: cfg.IBC_TOKEN,
        totalSupply: ibcAtomSupply || "0",
      },
      bridge: {
        address: cfg.BRIDGE,
        deliveredCount: bridgeCounters?.deliveredCount ?? null,
        outgoingSeq: bridgeCounters?.outgoingSeq ?? null,
      },
      tendermintLc: {
        address: cfg.TENDERMINT_LC,
        chainId: tendermintLcState?.chainId ?? null,
        latestHeight: tendermintLcState?.latestHeight ?? null,
        trustingPeriod: tendermintLcState?.trustingPeriod ?? null,
        frozen: tendermintLcState?.frozen ?? null,
      },
    },
    invariant: {
      escrow: escrow.toString(),
      supply: supply.toString(),
      holds: invariantHolds,
    },
  };
}

async function getState() {
  const now = Date.now();
  if (cachedState && now - lastFetch < cfg.POLL_INTERVAL_MS) return cachedState;
  if (fetchInFlight) return await fetchInFlight;

  fetchInFlight = fetchAllState();
  try {
    cachedState = await fetchInFlight;
    lastFetch = Date.now();
    return cachedState;
  } finally {
    fetchInFlight = null;
  }
}

module.exports = { getState };

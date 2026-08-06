/**
 * Central address loader for the bridge.
 *
 * Reads contract addresses from deploy/addresses.json (Fuji) and
 * deploy/cosmos_addresses.json (Cosmos), and exports them as a
 * flat object for use by the backend and the relayer.
 *
 * Both files are written by the deployment scripts:
 *   - deploy/deployEVM.ts        writes addresses.json
 *   - deploy/deployCosmWasm.sh   writes cosmos_addresses.json
 *
 * If either file is missing, this module throws with a clear message
 * telling the user to run the deployment scripts first.
 */
const fs = require("fs");
const path = require("path");

function readJson(relPath) {
  const abs = path.join(__dirname, relPath);
  if (!fs.existsSync(abs)) {
    throw new Error(
      `Address file not found: ${abs}\n\n` +
      `Run the deployment scripts before starting the backend or relayer:\n` +
      `  cd deploy && npx tsx deployEVM.ts   # writes addresses.json\n` +
      `  bash deploy/deployCosmWasm.sh       # writes cosmos_addresses.json\n`
    );
  }
  const raw = fs.readFileSync(abs, "utf-8").trim();
  if (!raw) {
    throw new Error(
      `Address file is empty: ${abs}\n` +
      `Re-run the corresponding deployment script.`
    );
  }
  return JSON.parse(raw);
}

const fuji = readJson("addresses.json");
const cosmos = readJson("cosmos_addresses.json");

module.exports = {
  // Fuji (Solidity)
  TENDERMINT_LC: fuji.TendermintLC,
  IBC_TOKEN: fuji.IBCToken,
  BRIDGE: fuji.Bridge,
  FUJI_CHAIN_ID: fuji.chainId,
  FUJI_INIT_HEIGHT: fuji.initHeight,
  FUJI_INIT_TIMESTAMP: fuji.initTimestamp,

  // Cosmos (CosmWasm)
  AVALANCHE_LC: cosmos.AvalancheLC,
  RECEIVER: cosmos.CosmosReceiver,
  COSMOS_CHAIN_ID: cosmos.chainId,
  TOKEN_DENOM: cosmos.token_denom,
};

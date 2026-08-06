import { ethers } from "ethers";
import * as fs from "fs";
import * as path from "path";

const FUJI_RPC =
  process.env.FUJI_RPC || "https://api.avax-test.network/ext/bc/C/rpc";
const FUJI_KEY = process.env.FUJI_KEY;
const CHAIN_ID = 43113;
const OUT = path.join(__dirname, "..", "contracts", "out");

const COSMOS_VALIDATORS: Array<[string, number]> = [
  ["0x70997970C51812dc3A010C7d01b50e0d17dc79C8", 40],
  ["0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", 35],
  ["0x90F79bf6EB2c4f870365E785982E1f101E93b906", 25],
];

/// Loads a Foundry compilation artifact and returns its ABI and deployable bytecode.
function loadArtifact(
  file: string,
  name: string,
): { abi: any; bytecode: string } {
  const p = path.join(OUT, file, `${name}.json`);
  if (!fs.existsSync(p)) {
    throw new Error(
      `artifact not found: ${p} (run 'forge build' in contracts/ first)`,
    );
  }
  const json = JSON.parse(fs.readFileSync(p, "utf8"));
  return { abi: json.abi, bytecode: json.bytecode.object };
}

/// Deploys TendermintLC, IBCToken, and Bridge to Fuji in order and wires the token to the bridge.
async function main(): Promise<void> {
  if (!FUJI_KEY) throw new Error("set FUJI_KEY env var");
  const provider = new ethers.JsonRpcProvider(FUJI_RPC, CHAIN_ID);
  const wallet = new ethers.Wallet(FUJI_KEY, provider);
  console.log("deployer:", wallet.address);
  console.log(
    "balance :",
    ethers.formatEther(await provider.getBalance(wallet.address)),
    "AVAX",
  );

  const lcArt = loadArtifact("TendermintLC.sol", "TendermintLC");
  const tokenArt = loadArtifact("IBCToken.sol", "IBCToken");
  const bridgeArt = loadArtifact("Bridge.sol", "Bridge");

  const now = Math.floor(Date.now() / 1000);
  const trustingPeriod = 1209600n;
  const initHeight = 1n;
  const initAppHash = ethers.id("genesis-mychain");
  const initTimestamp = BigInt(now);

  const lcFactory = new ethers.ContractFactory(
    lcArt.abi,
    lcArt.bytecode,
    wallet,
  );
  const lc = await lcFactory.deploy(
    "mychain",
    trustingPeriod,
    initHeight,
    initAppHash,
    initTimestamp,
    COSMOS_VALIDATORS,
  );
  await lc.waitForDeployment();
  const lcAddr = await lc.getAddress();
  console.log("TendermintLC:", lcAddr);

  const tokenFactory = new ethers.ContractFactory(
    tokenArt.abi,
    tokenArt.bytecode,
    wallet,
  );
  const token = await tokenFactory.deploy();
  await token.waitForDeployment();
  const tokenAddr = await token.getAddress();
  console.log("IBCToken    :", tokenAddr);

  const bridgeFactory = new ethers.ContractFactory(
    bridgeArt.abi,
    bridgeArt.bytecode,
    wallet,
  );
  const bridge = await bridgeFactory.deploy(lcAddr, tokenAddr);
  await bridge.waitForDeployment();
  const bridgeAddr = await bridge.getAddress();
  console.log("Bridge      :", bridgeAddr);

  const tokenContract = new ethers.Contract(tokenAddr, tokenArt.abi, wallet);
  const setTx = await tokenContract.setBridge(bridgeAddr);
  await setTx.wait();
  console.log("token.setBridge ->", bridgeAddr);

  const addresses = {
    network: "fuji",
    chainId: CHAIN_ID,
    deployer: wallet.address,
    TendermintLC: lcAddr,
    IBCToken: tokenAddr,
    Bridge: bridgeAddr,
    initHeight: Number(initHeight),
    initTimestamp: now,
  };
  const outPath = path.join(__dirname, "addresses.json");
  fs.writeFileSync(outPath, JSON.stringify(addresses, null, 2));
  console.log("wrote", outPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

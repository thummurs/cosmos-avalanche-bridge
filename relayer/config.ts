import { ethers } from "ethers";
import { SigningCosmWasmClient } from "@cosmjs/cosmwasm-stargate";
import { DirectSecp256k1HdWallet } from "@cosmjs/proto-signing";
import { GasPrice } from "@cosmjs/stargate";
import * as path from "path";
import * as fs from "fs";

function findAddressLoader(): string {
  let dir = __dirname;
  for (let i = 0; i < 5; i++) {
    const candidate = path.join(dir, "deploy", "loadAddresses.js");
    if (fs.existsSync(candidate)) return candidate;
    dir = path.dirname(dir);
  }
  throw new Error("Could not locate deploy/loadAddresses.js");
}
// eslint-disable-next-line @typescript-eslint/no-var-requires
const addresses = require(findAddressLoader());

export const COSMOS_RPC = process.env.COSMOS_RPC || "http://localhost:26657";
export const FUJI_RPC =
  process.env.FUJI_RPC || "https://api.avax-test.network/ext/bc/C/rpc";
export const FUJI_CHAIN_ID = 43113;
export const COSMOS_CHAIN_ID = "mychain";
export const AVAX_CHAIN_ID = "fuji";

export const FUJI_KEY = process.env.FUJI_KEY || "";

// Testnet dev mnemonic for Alice, used only on the local wasmd chain spun up
// by scripts/initWasmd.sh. The address derived from this mnemonic exists only
// on that local chain and has no value on any production Cosmos network.
// Safe to publish. For real deployments, always set ALICE_MNEMONIC via env.
export const ALICE_MNEMONIC =
  process.env.ALICE_MNEMONIC ||
  "will faculty piano wire cabin oak father surprise tongue phrase multiply glass liberty pride giraffe wine inherit visual essence siren picnic save huge vessel";
export const BOB_EVM = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
export const ALICE_COSMOS = "cosmos1ytjherx4re7342gvptu4cfuf9j6gw5gl665g88";

export const TRANSFER_AMOUNT = 10_000_000n;
export const TOKEN_DENOM = process.env.TOKEN_DENOM || "uatom";
export const COSMOS_GAS_PRICE = process.env.COSMOS_GAS_PRICE || "0.025stake";

// Contract addresses read from deploy/addresses.json and deploy/cosmos_addresses.json.
// Env vars can still override for testing / migration scenarios.
export const TENDERMINT_LC =
  process.env.TENDERMINT_LC || addresses.TENDERMINT_LC;
export const IBC_TOKEN = process.env.IBC_TOKEN || addresses.IBC_TOKEN;
export const BRIDGE = process.env.BRIDGE || addresses.BRIDGE;

export const AVALANCHE_LC = process.env.AVALANCHE_LC || addresses.AVALANCHE_LC;
export const RECEIVER = process.env.RECEIVER || addresses.RECEIVER;
export const ESCROW_COSMOS = RECEIVER;

export interface ValidatorKey {
  addr: string;
  key: string;
  power: number;
}

export const COSMOS_VALIDATORS: ValidatorKey[] = [
  {
    addr: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8",
    key: "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d",
    power: 40,
  },
  {
    addr: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    key: "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a",
    power: 35,
  },
  {
    addr: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    key: "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6",
    power: 25,
  },
];
export const AVAX_VALIDATORS: ValidatorKey[] = COSMOS_VALIDATORS;

export const TENDERMINT_LC_ABI = [
  "function updateClient((string chainId, uint64 height, uint64 timestamp, bytes32 appHash) h, (address validatorAddr, bytes signature)[] sigs)",
  "function clientState() view returns (string chainId, uint64 latestHeight, uint256 trustingPeriod, bool frozen)",
  "function hasVerifiedHeight(uint64 height) view returns (bool)",
  "function isFrozen() view returns (bool)",
  "event ClientUpdated(uint64 indexed height, bytes32 appHash)",
];

export const BRIDGE_ABI = [
  "function receiveTransfer(uint64 sequence, string sender, address recipient, uint256 amount, string denom, uint64 proofHeight)",
  "function burnAndSend(uint256 amount, string cosmosRecipient, uint64 timeoutHeight)",
  "function isDelivered(uint64 sequence) view returns (bool)",
  "function deliveredCount() view returns (uint64)",
  "function tokenBalance(address account) view returns (uint256)",
  "event BurnPacket(uint64 indexed sequence, address indexed sender, string cosmosRecipient, uint256 amount, uint64 timeoutHeight)",
];

export const fujiProvider = new ethers.JsonRpcProvider(FUJI_RPC, FUJI_CHAIN_ID);

let _fujiSigner: ethers.NonceManager | null = null;
/// Returns a singleton nonce-managed Fuji signer shared across relayers to avoid nonce races.
export function fujiSigner(): ethers.NonceManager {
  if (!_fujiSigner) {
    _fujiSigner = new ethers.NonceManager(
      new ethers.Wallet(FUJI_KEY, fujiProvider),
    );
  }
  return _fujiSigner;
}

let _cosmos: { client: SigningCosmWasmClient; address: string } | null = null;
/// Returns a singleton signing CosmWasm client plus Alice's address, connecting on first call.
export async function getCosmos(): Promise<{
  client: SigningCosmWasmClient;
  address: string;
}> {
  if (_cosmos) return _cosmos;
  const wallet = await DirectSecp256k1HdWallet.fromMnemonic(ALICE_MNEMONIC, {
    prefix: "cosmos",
  });
  const accounts = await wallet.getAccounts();
  const client = await SigningCosmWasmClient.connectWithSigner(
    COSMOS_RPC,
    wallet,
    {
      gasPrice: GasPrice.fromString(COSMOS_GAS_PRICE),
    },
  );
  _cosmos = { client, address: accounts[0].address };
  return _cosmos;
}

/// Computes keccak256(abi.encode(string,uint64,uint64,bytes32)) matching both light clients' sign bytes.
export function headerDigest(
  chainId: string,
  height: bigint,
  timestamp: bigint,
  hash: string,
): string {
  const enc = ethers.AbiCoder.defaultAbiCoder().encode(
    ["string", "uint64", "uint64", "bytes32"],
    [chainId, height, timestamp, hash],
  );
  return ethers.keccak256(enc);
}

/// Produces a 65-byte (r,s,v) signature over a digest using a raw secp256k1 sign.
export function signDigest(privKey: string, digest: string): string {
  return new ethers.SigningKey(privKey).sign(digest).serialized;
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((r) => setTimeout(r, ms));

export const state = { running: true };

/// Serializes async operations so only one runs at a time.
export class Mutex {
  private p: Promise<void> = Promise.resolve();
  async run<T>(fn: () => Promise<T>): Promise<T> {
    const prev = this.p;
    let release!: () => void;
    this.p = new Promise<void>((r) => (release = r));
    await prev;
    try {
      return await fn();
    } finally {
      release();
    }
  }
}
export const cosmosTxMutex = new Mutex();

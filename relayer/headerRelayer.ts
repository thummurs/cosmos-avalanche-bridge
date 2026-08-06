import { ethers } from "ethers";
import {
  COSMOS_CHAIN_ID,
  COSMOS_RPC,
  COSMOS_VALIDATORS,
  TENDERMINT_LC,
  TENDERMINT_LC_ABI,
  fujiProvider,
  fujiSigner,
  headerDigest,
  signDigest,
  sleep,
  state,
} from "./config";

interface CosmosHead {
  height: bigint;
  timestamp: bigint;
  appHash: string;
}

/// Fetches the latest Cosmos height, block time, and app hash from the CometBFT status endpoint.
async function fetchCosmosHead(): Promise<CosmosHead | null> {
  const res: any = await (globalThis as any).fetch(`${COSMOS_RPC}/status`);
  if (!res.ok) return null;
  const json: any = await res.json();
  const info = json?.result?.sync_info;
  if (!info) return null;
  const height = BigInt(info.latest_block_height);
  const timestamp = BigInt(
    Math.floor(Date.parse(info.latest_block_time) / 1000),
  );
  const raw = String(info.latest_app_hash || "").toLowerCase();
  const appHash = "0x" + raw.padStart(64, "0").slice(-64);
  return { height, timestamp, appHash };
}

/// Signs a Cosmos header digest with every hardcoded Cosmos validator key.
function signCommit(digest: string): Array<[string, string]> {
  return COSMOS_VALIDATORS.map(
    (v) => [v.addr, signDigest(v.key, digest)] as [string, string],
  );
}

/// Continuously relays new Cosmos headers to the TendermintLC contract on Avalanche.
export async function runHeaderRelayer(): Promise<void> {
  const lc = new ethers.Contract(
    TENDERMINT_LC,
    TENDERMINT_LC_ABI,
    fujiSigner(),
  );
  const lcRead = new ethers.Contract(
    TENDERMINT_LC,
    TENDERMINT_LC_ABI,
    fujiProvider,
  );
  const cs = await lcRead.clientState();
  let lastRelayed: bigint = cs.latestHeight;
  console.log(`[header] start, lc latestHeight=${lastRelayed}`);

  while (state.running) {
    try {
      const head = await fetchCosmosHead();
      if (head && head.height > lastRelayed) {
        const digest = headerDigest(
          COSMOS_CHAIN_ID,
          head.height,
          head.timestamp,
          head.appHash,
        );
        const sigs = signCommit(digest);
        const header = [
          COSMOS_CHAIN_ID,
          head.height,
          head.timestamp,
          head.appHash,
        ];
        const tx = await lc.updateClient(header, sigs);
        await tx.wait();
        lastRelayed = head.height;
        console.log(
          `[header] relayed cosmos height ${head.height} -> ${tx.hash}`,
        );
      }
    } catch (e: any) {
      console.error(`[header] error: ${e?.shortMessage || e?.message || e}`);
    }
    await sleep(6000);
  }
}

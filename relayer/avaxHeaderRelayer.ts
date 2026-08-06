import {
  AVALANCHE_LC,
  AVAX_CHAIN_ID,
  AVAX_VALIDATORS,
  cosmosTxMutex,
  fujiProvider,
  getCosmos,
  headerDigest,
  signDigest,
  sleep,
  state,
} from "./config";

/// Reads the latest Avalanche height verified by the AvalancheLC CosmWasm contract.
async function avaxLcLatestHeight(): Promise<number> {
  const { client } = await getCosmos();
  const res: any = await client.queryContractSmart(AVALANCHE_LC, {
    latest_height: {},
  });
  return Number(res.height);
}

/// Signs an Avalanche header digest with every hardcoded Avalanche validator key.
function signHeader(
  digest: string,
): Array<{ validator_addr: string; signature: string }> {
  return AVAX_VALIDATORS.map((v) => ({
    validator_addr: v.addr,
    signature: signDigest(v.key, digest),
  }));
}

/// Continuously relays new Avalanche block headers to the AvalancheLC contract on Cosmos.
export async function runAvaxHeaderRelayer(): Promise<void> {
  const { client, address } = await getCosmos();
  let lastRelayed = await avaxLcLatestHeight();
  console.log(`[avax-header] start, avalanche-lc latestHeight=${lastRelayed}`);

  while (state.running) {
    try {
      const head = await fujiProvider.getBlockNumber();
      if (head > lastRelayed) {
        const block = await fujiProvider.getBlock(head);
        if (block && block.hash) {
          const height = BigInt(head);
          const timestamp = BigInt(block.timestamp);
          const digest = headerDigest(
            AVAX_CHAIN_ID,
            height,
            timestamp,
            block.hash,
          );
          const msg = {
            submit_header: {
              height: head,
              block_hash: block.hash,
              timestamp: block.timestamp,
              signatures: signHeader(digest),
            },
          };
          const res = await cosmosTxMutex.run(() =>
            client.execute(address, AVALANCHE_LC, msg, "auto"),
          );
          lastRelayed = head;
          console.log(
            `[avax-header] relayed fuji block ${head} -> ${res.transactionHash}`,
          );
        }
      }
    } catch (e: any) {
      console.error(`[avax-header] error: ${e?.message || e}`);
    }
    await sleep(6000);
  }
}

import { ethers } from "ethers";
import {
  AVALANCHE_LC,
  BRIDGE,
  BRIDGE_ABI,
  RECEIVER,
  cosmosTxMutex,
  fujiProvider,
  getCosmos,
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

/// Continuously relays Bridge BurnPacket events to CosmosReceiver.ReceivePacket on Cosmos.
export async function runAvaxPacketRelayer(): Promise<void> {
  const { client, address } = await getCosmos();
  const bridge = new ethers.Contract(BRIDGE, BRIDGE_ABI, fujiProvider);
  let fromBlock = await fujiProvider.getBlockNumber();
  const processed = new Set<string>();
  console.log(
    `[avax-packet] start, watching BurnPacket from block ${fromBlock}`,
  );

  while (state.running) {
    try {
      const toBlock = await fujiProvider.getBlockNumber();
      if (toBlock >= fromBlock) {
        const logs = await bridge.queryFilter(
          bridge.filters.BurnPacket(),
          fromBlock,
          toBlock,
        );
        for (const log of logs) {
          if (!("args" in log)) continue;
          const key = `${log.transactionHash}:${log.index}`;
          if (processed.has(key)) continue;
          const args = (log as ethers.EventLog).args;
          const sequence: bigint = args[0];
          const sender: string = args[1];
          const cosmosRecipient: string = args[2];
          const amount: bigint = args[3];

          let proofHeight = await avaxLcLatestHeight();
          while (state.running && proofHeight < log.blockNumber) {
            await sleep(6000);
            proofHeight = await avaxLcLatestHeight();
          }
          const msg = {
            receive_packet: {
              sequence: Number(sequence),
              avax_sender: sender,
              cosmos_recipient: cosmosRecipient,
              amount: amount.toString(),
              proof_height: proofHeight,
            },
          };
          const res = await cosmosTxMutex.run(() =>
            client.execute(address, RECEIVER, msg, "auto"),
          );
          processed.add(key);
          console.log(
            `[avax-packet] delivered seq=${sequence} amount=${amount} -> ${res.transactionHash}`,
          );
        }
        fromBlock = toBlock + 1;
      }
    } catch (e: any) {
      console.error(`[avax-packet] error: ${e?.message || e}`);
    }
    await sleep(4000);
  }
}

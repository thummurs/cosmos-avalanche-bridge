import { ethers } from "ethers";
import { StargateClient } from "@cosmjs/stargate";
import { Tx } from "cosmjs-types/cosmos/tx/v1beta1/tx";
import {
  BOB_EVM,
  BRIDGE,
  BRIDGE_ABI,
  COSMOS_RPC,
  ESCROW_COSMOS,
  TENDERMINT_LC,
  TENDERMINT_LC_ABI,
  TOKEN_DENOM,
  fujiProvider,
  fujiSigner,
  sleep,
  state,
} from "./config";

/// Reads the latest height verified by the TendermintLC light client.
async function lcLatestHeight(): Promise<bigint> {
  const lc = new ethers.Contract(
    TENDERMINT_LC,
    TENDERMINT_LC_ABI,
    fujiProvider,
  );
  const cs = await lc.clientState();
  return cs.latestHeight as bigint;
}

/// Extracts the sender and uatom-style amount sent to the escrow from a transfer event tx.
function parseEscrowTransfer(
  tx: any,
): { sender: string; amount: bigint } | null {
  for (const ev of tx.events) {
    if (ev.type !== "transfer") continue;
    const attrs: Record<string, string> = {};
    for (const a of ev.attributes) attrs[a.key] = a.value;
    if (attrs.recipient === ESCROW_COSMOS) {
      const m = (attrs.amount || "").match(/^(\d+)/);
      if (m) return { sender: attrs.sender || "", amount: BigInt(m[1]) };
    }
  }
  return null;
}

/// Parses the transaction memo for a "bridge:<0x...>" recipient.
/// Decodes the raw protobuf tx bytes to reach body.memo, then matches the pattern.
/// Returns checksummed EVM address if found, else null (caller should fall back).
function parseAvaxRecipientFromMemo(tx: any): string | null {
  let memo: string | undefined;
  try {
    if (tx.tx instanceof Uint8Array) {
      const decoded = Tx.decode(tx.tx);
      memo = decoded.body?.memo;
    }
  } catch (e) {
    // Decode failure means we can't extract the memo — fall back cleanly.
    return null;
  }
  if (!memo || typeof memo !== "string") return null;

  const match = memo.match(/bridge:(0x[0-9a-fA-F]{40})/);
  if (!match) return null;

  try {
    return ethers.getAddress(match[1]);
  } catch {
    return null;
  }
}

/// Continuously relays Cosmos escrow deposits to Bridge.receiveTransfer on Avalanche.
/// The Avalanche mint recipient is read from the Cosmos transaction memo
/// ("bridge:<0x...>"); if absent or malformed, falls back to BOB_EVM.
export async function runPacketRelayer(): Promise<void> {
  const cosmos = await StargateClient.connect(COSMOS_RPC);
  const bridge = new ethers.Contract(BRIDGE, BRIDGE_ABI, fujiSigner());
  const bridgeRead = new ethers.Contract(BRIDGE, BRIDGE_ABI, fujiProvider);
  let nextSeq: bigint = (await bridgeRead.deliveredCount()) + 1n;
  const processed = new Set<string>();
  console.log(`[packet] start, nextSeq=${nextSeq}, escrow=${ESCROW_COSMOS}`);

  while (state.running) {
    try {
      const txs = await cosmos.searchTx(
        `transfer.recipient='${ESCROW_COSMOS}'`,
      );
      for (const tx of txs) {
        if (processed.has(tx.hash)) continue;
        const parsed = parseEscrowTransfer(tx);
        if (!parsed || parsed.amount === 0n) {
          processed.add(tx.hash);
          continue;
        }

        const memoRecipient = parseAvaxRecipientFromMemo(tx);
        const recipient = memoRecipient || BOB_EVM;
        const recipientSource = memoRecipient ? "memo" : "fallback";

        const transferHeight = BigInt(tx.height);
        let proofHeight = await lcLatestHeight();
        while (state.running && proofHeight < transferHeight) {
          await sleep(3000);
          proofHeight = await lcLatestHeight();
        }

        const seq = nextSeq;
        if (!(await bridgeRead.isDelivered(seq))) {
          const txr = await bridge.receiveTransfer(
            seq,
            parsed.sender,
            recipient,
            parsed.amount,
            TOKEN_DENOM,
            proofHeight,
          );
          await txr.wait();
          console.log(
            `[packet] delivered seq=${seq} amount=${parsed.amount} recipient=${recipient} (${recipientSource}) proofHeight=${proofHeight} -> ${txr.hash}`,
          );
        }
        nextSeq = seq + 1n;
        processed.add(tx.hash);
      }
    } catch (e: any) {
      console.error(`[packet] error: ${e?.shortMessage || e?.message || e}`);
    }
    await sleep(3000);
  }
}

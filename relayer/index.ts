import { runHeaderRelayer } from "./headerRelayer";
import { runPacketRelayer } from "./packetRelayer";
import { runAvaxHeaderRelayer } from "./avaxHeaderRelayer";
import { runAvaxPacketRelayer } from "./avaxPacketRelayer";
import { state } from "./config";

/// Starts all four relayers in parallel and shuts them down gracefully on SIGINT.
async function main(): Promise<void> {
  console.log("starting IBC v2 bridge relayer (4 directions)");
  process.on("SIGINT", () => {
    console.log("\nshutting down...");
    state.running = false;
    setTimeout(() => process.exit(0), 1000);
  });
  await Promise.all([
    runHeaderRelayer(),
    runPacketRelayer(),
    runAvaxHeaderRelayer(),
    runAvaxPacketRelayer(),
  ]);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

const { ethers } = require("ethers");
const {
  getCosmosSigner,
  getEvmSigner,
  getDeployerSigner,
  resolveCosmosAddress,
  resolveAvaxAddress,
} = require("./signers");
const cfg = require("./config");

const BRIDGE_ABI = [
  "function burnAndSend(uint256 amount, string calldata cosmosRecipient, uint64 timeoutHeight) external",
];

// -----------------------------------------------------------------------------
// Auto-fund an Avalanche user's gas balance if it's below the threshold.
// Silent — runs before every burn. No UI.
// -----------------------------------------------------------------------------
async function ensureAvaxGas(userName) {
  const userAddr = resolveAvaxAddress(userName);
  const deployer = getDeployerSigner();
  const provider = deployer.provider;

  const balance = await provider.getBalance(userAddr);
  const min = BigInt(cfg.AVAX_MIN_GAS_BALANCE);
  if (balance >= min) return { funded: false, balance: balance.toString() };

  const topup = BigInt(cfg.AVAX_TOPUP_AMOUNT);
  console.log(`[gas] topping up ${userName} (${userAddr}) with ${topup} wei`);
  const tx = await deployer.sendTransaction({ to: userAddr, value: topup });
  const receipt = await tx.wait();
  console.log(`[gas] ${userName} funded, txHash=${tx.hash}`);
  return { funded: true, txHash: tx.hash, blockNumber: receipt.blockNumber };
}

// -----------------------------------------------------------------------------
// Direction 1: named Cosmos sender deposits uatom to the escrow.
// The Avalanche recipient is written into the transaction memo as
// "bridge:<hex-address>" so the relayer (after Phase C) can parse it.
// -----------------------------------------------------------------------------
async function sendCosmosDeposit({ sender, avaxRecipient, amount }) {
  const senderKey = sender.toLowerCase();
  const client = await getCosmosSigner(senderKey);
  const senderAddr = resolveCosmosAddress(senderKey);
  const recipientAddr = resolveAvaxAddress(avaxRecipient);

  const memo = `bridge:${recipientAddr}`;

  console.log(
    `[tx] deposit: ${senderKey} → escrow, amount=${amount}, memoRecipient=${recipientAddr}`,
  );
  const result = await client.sendTokens(
    senderAddr,
    cfg.RECEIVER,
    [{ denom: "uatom", amount: amount.toString() }],
    "auto",
    memo,
  );

  return {
    txHash: result.transactionHash,
    height: result.height,
    code: result.code,
    rawLog: result.rawLog,
    sender: senderAddr,
    memoRecipient: recipientAddr,
  };
}

// -----------------------------------------------------------------------------
// Direction 2: named Avalanche user burns ibcATOM, uatom released to a named
// Cosmos recipient (or arbitrary cosmos1... address).
// -----------------------------------------------------------------------------
async function sendAvalancheBurn({ sender, cosmosRecipient, amount }) {
  const senderKey = sender.toLowerCase();

  // Silently ensure the burner has gas before they submit
  await ensureAvaxGas(senderKey);

  const signer = getEvmSigner(senderKey);
  const senderAddr = resolveAvaxAddress(senderKey);
  const recipientAddr = resolveCosmosAddress(cosmosRecipient);

  const bridge = new ethers.Contract(cfg.BRIDGE, BRIDGE_ABI, signer);
  const timeoutHeight = 9999999999n;

  console.log(
    `[tx] burn: ${senderKey} (${senderAddr}) burning ${amount}, recipient=${recipientAddr}`,
  );
  const tx = await bridge.burnAndSend(amount, recipientAddr, timeoutHeight);
  const receipt = await tx.wait();

  return {
    txHash: tx.hash,
    blockNumber: receipt.blockNumber,
    status: receipt.status,
    sender: senderAddr,
    cosmosRecipient: recipientAddr,
    snowtraceUrl: `https://testnet.snowtrace.io/tx/${tx.hash}`,
  };
}

module.exports = {
  sendCosmosDeposit,
  sendAvalancheBurn,
  ensureAvaxGas,
};

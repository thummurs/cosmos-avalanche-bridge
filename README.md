# Cosmos ↔ Avalanche IBC v2 Bridge

An IBC v2-style two-way bridge between a Cosmos SDK chain (local `wasmd`) and the Avalanche Fuji public testnet. Implements symmetric light-client verification in Solidity (Fuji) and Rust/CosmWasm (Cosmos), with an off-chain untrusted TypeScript relayer and a React dashboard for live inspection.

Developed as part of an MSc Computer Science dissertation at Trinity College Dublin, supervised by Dr. Hitesh Tewari.

***

## What this project demonstrates

* **Symmetric verification harness**: the same 2/3 BFT signature-threshold verification implemented in both Solidity (on Avalanche) and Rust (on Cosmos), with byte-identical digest construction so signatures verify across virtual machines.
* **Trust-minimized design**: the off-chain relayer has no authority to move funds. Every action it triggers is verified by on-chain contracts against source-chain block signatures. Forging value requires forging validator signatures.
* **Real public-testnet execution**: the Avalanche side runs against the actual Fuji testnet. Every transaction is externally verifiable on [Snowtrace](https://testnet.snowtrace.io/).

## How it works

The bridge uses the classic **lock-and-mint** model:

1. **Cosmos → Avalanche**: a user locks native tokens in an escrow contract on Cosmos. The relayer submits the block header to a Cosmos light client on Avalanche. Once verified, the Bridge contract mints wrapped tokens (`ibcATOM`, an ERC-20) on Avalanche.
2. **Avalanche → Cosmos**: a user burns wrapped tokens on Avalanche. The relayer submits the block header to an Avalanche light client on Cosmos. Once verified, the receiver contract releases the underlying tokens from escrow.

**The invariant**: locked tokens on Cosmos always equals wrapped tokens on Avalanche. If it holds, every wrapped token is redeemable for a real one.

## Architecture

Five components — two smart contracts on each chain, plus one off-chain process:

| Component | Chain | Language | Role |
|-----------|-------|----------|------|
| `Receiver` | Cosmos | Rust / CosmWasm | Escrow: holds locked tokens, releases on verified burn |
| `AvalancheLC` | Cosmos | Rust / CosmWasm | Light client: verifies Avalanche block signatures |
| `TendermintLC` | Avalanche | Solidity | Light client: verifies Cosmos block signatures |
| `Bridge` | Avalanche | Solidity | Receives verified transfers, initiates burns |
| `IBCToken` | Avalanche | Solidity | Wrapped ERC-20 token (`ibcATOM`) |
| `Relayer` | off-chain | TypeScript | Untrusted messenger between chains |

The relayer runs four parallel loops: one for each direction × header/packet.

## Repository layout

```
.
├── contracts/            # Solidity contracts (TendermintLC, Bridge, IBCToken)
├── cosmwasm/
│   ├── avalanche-lc/     # Rust: Avalanche light client
│   └── cosmos-receiver/  # Rust: escrow + packet receiver
├── relayer/              # TypeScript: 4-thread relayer
├── deploy/               # Deployment scripts (Solidity + CosmWasm)
├── scripts/              # Local chain initialization (wasmd genesis)
├── ui/
│   ├── backend/          # Node/Express API on port 4000
│   └── frontend/         # Vite/React/Tailwind dashboard on port 3000
└── artifacts/            # Demo evidence (transaction hashes, screenshots)
```

## Quick start

### Prerequisites

* macOS or Linux
* Node.js 20+
* Rust 1.81 with `wasm32-unknown-unknown` target:

```bash
  rustup target add wasm32-unknown-unknown
```

* [Foundry](https://book.getfoundry.sh/) (for Solidity)
* [`wasmd`](https://github.com/CosmWasm/wasmd) **v0.53.2** (newer versions have breaking changes)
* `jq` (`brew install jq` on macOS)
* A funded Fuji testnet wallet ([faucet](https://faucet.avax.network))

### Setup

```bash
# 1. Clone
git clone https://github.com/thummurs/cosmos-avalanche-bridge.git
cd cosmos-avalanche-bridge

# 2. Configure environment
cp .env.example .envrc
# Edit .envrc to set your FUJI_KEY

# 3. Install dependencies
(cd relayer && npm install)
(cd ui/backend && npm install)
(cd ui/frontend && npm install)

# 4. Initialize the local Cosmos chain
bash scripts/initWasmd.sh

# 5. Start the chain (terminal 1)
wasmd start --home ~/.mychain

# 6. Deploy Solidity contracts to Fuji
source .envrc
(cd deploy && npx tsx deployEVM.ts)

# 7. Deploy CosmWasm contracts to local chain
bash deploy/deployCosmWasm.sh

# 8. The relayer and backend read addresses.json + cosmos_addresses.json
# automatically at startup — no manual config edits needed.

# 9. Start the relayer (terminal 2)
(cd relayer && npm run build && source ../.envrc && npm start)

# 10. Start the backend (terminal 3)
(cd ui/backend && source ../../.envrc && npm start)

# 11. Start the frontend (terminal 4)
(cd ui/frontend && npm run dev)

# Open http://localhost:3000
```

The dashboard shows live balances, the invariant status, and buttons to trigger transfers in both directions.

## Trust model

What the bridge trusts:

1. **Light client verification code is correct** — the on-chain contracts that verify signatures.
2. **At least 2/3 of validators by stake are honest** — Tendermint's BFT safety assumption, inherited by this bridge.
3. **secp256k1 is cryptographically sound** — the signature scheme used on both sides.

What the bridge does **not** trust:

* The relayer (any action it triggers is verified on-chain)
* Any single operator
* External oracles or governance
* The chains' own security beyond BFT (the bridge inherits it, doesn't exceed it)

## Documented simplifications

This is a research demonstration, not a production system. Three areas are deliberately simplified and documented:

### 1. Signature scheme substitution

* Real Cosmos uses **Ed25519**; real Avalanche uses **BLS**.
* This bridge uses **secp256k1** on both sides.
* Rationale: EVM has a native `ecrecover` precompile (~3000 gas). Ed25519 in pure Solidity costs ~1.5M gas (~500× more). CosmWasm has `secp256k1_recover_pubkey` as a host function but not BLS.
* The verification logic itself (2/3 threshold, digest construction, replay protection) is production-realistic.

### 2. Committee-based validator set

* 3 demo validators with fixed stakes instead of real Cosmos/Avalanche validator sets.
* Set is fixed at deployment (no rotation).
* Production would use real validators with independent operators.

### 3. No Merkle state-inclusion proofs

* The Bridge trusts the relayer's claim about transaction contents.
* Production IBC verifies transactions cryptographically against the block's `data_hash` via ICS-23 Merkle proofs.
* This is the **biggest documented gap** and the main proposed future work — estimated 3–5 weeks to implement.

## Future work

* **Merkle proof verification** — cryptographic transaction-inclusion proofs against block roots
* **Real validator integration** with validator-set rotation
* **Misbehaviour detection** — freeze the light client on validator equivocation
* **BLS signature support** in CosmWasm to close the signature-scheme substitution
* **Scalability** — signature aggregation (BLS or ZK-based) for large validator sets

## Live evidence

Recent transactions on Fuji testnet:

* ibcATOM token contract: [`0xB32D3aAFD60199038C85a383820C0e19d9B4BAbe`](https://testnet.snowtrace.io/token/0xB32D3aAFD60199038C85a383820C0e19d9B4BAbe)
* Bridge contract: [`0x11ed4CB7Cf33A004FEd5F68B710b7d2633B5A826`](https://testnet.snowtrace.io/address/0x11ed4CB7Cf33A004FEd5F68B710b7d2633B5A826)
* TendermintLC contract: [`0x7BcD6D3d3b0815E32e19eC6c922c7FfEEA0f7E5B`](https://testnet.snowtrace.io/address/0x7BcD6D3d3b0815E32e19eC6c922c7FfEEA0f7E5B)

## License

MIT — see [LICENSE](LICENSE).

## Acknowledgments

Developed as an MSc Computer Science dissertation at [Trinity College Dublin](https://www.tcd.ie/scss/), School of Computer Science & Statistics. Supervisor: Dr. Hitesh Tewari.

## Contact

Sai Ruthwik Thummurugoti · MSc Computer Science, Trinity College Dublin

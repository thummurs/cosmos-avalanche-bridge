const express = require("express");
const cors = require("cors");
const cfg = require("./config");
const { getState } = require("./state");
const { sendCosmosDeposit, sendAvalancheBurn } = require("./transactions");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: Date.now() });
});

app.get("/api/state", async (req, res) => {
  try {
    const state = await getState();
    res.json(state);
  } catch (err) {
    console.error("state endpoint error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Direction 1: sender ∈ {alice, bob, charlie}, avaxRecipient ∈ {ryan, sarah, tom}
app.post("/api/tx/deposit", async (req, res) => {
  try {
    const { sender, avaxRecipient, amount } = req.body;
    if (!sender || !cfg.COSMOS_USERS[sender.toLowerCase()]) {
      return res
        .status(400)
        .json({ error: "sender must be alice/bob/charlie" });
    }
    if (!avaxRecipient || !cfg.AVAX_USERS[avaxRecipient.toLowerCase()]) {
      return res
        .status(400)
        .json({ error: "avaxRecipient must be ryan/sarah/tom" });
    }
    if (!amount || !/^\d+$/.test(amount.toString())) {
      return res.status(400).json({ error: "amount required (raw integer)" });
    }

    const result = await sendCosmosDeposit({
      sender,
      avaxRecipient,
      amount: amount.toString(),
    });
    res.json(result);
  } catch (err) {
    console.error("deposit tx error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Direction 2: sender ∈ {ryan, sarah, tom}, cosmosRecipient ∈ {alice, bob, charlie} or cosmos1...
app.post("/api/tx/burn", async (req, res) => {
  try {
    const { sender, cosmosRecipient, amount } = req.body;
    if (!sender || !cfg.AVAX_USERS[sender.toLowerCase()]) {
      return res.status(400).json({ error: "sender must be ryan/sarah/tom" });
    }
    if (!cosmosRecipient) {
      return res.status(400).json({ error: "cosmosRecipient required" });
    }
    if (!amount || !/^\d+$/.test(amount.toString())) {
      return res.status(400).json({ error: "amount required (raw integer)" });
    }

    const result = await sendAvalancheBurn({
      sender,
      cosmosRecipient,
      amount: amount.toString(),
    });
    res.json(result);
  } catch (err) {
    console.error("burn tx error:", err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(cfg.PORT, () => {
  console.log(`Backend running on http://localhost:${cfg.PORT}`);
  console.log(`Cosmos users: ${Object.keys(cfg.COSMOS_USERS).join(", ")}`);
  console.log(`Avalanche users: ${Object.keys(cfg.AVAX_USERS).join(", ")}`);
  console.log(`FUJI_KEY: ${process.env.FUJI_KEY ? "loaded" : "NOT LOADED"}`);
});

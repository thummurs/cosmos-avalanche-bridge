import React, { useState } from 'react';
import ActionPanel from './ActionPanel.jsx';
import { sendDeposit, sendBurn } from '../api';

const COSMOS_USERS = ['alice', 'bob', 'charlie'];
const AVAX_USERS = ['ryan', 'sarah', 'tom'];

export default function ActionsSection({ state }) {
  // Direction 1 state
  const [d1Sender, setD1Sender] = useState('alice');
  const [d1Recipient, setD1Recipient] = useState('ryan');

  // Direction 2 state
  const [d2Sender, setD2Sender] = useState('ryan');
  const [d2Recipient, setD2Recipient] = useState('alice');
  const [d2CustomRecipient, setD2CustomRecipient] = useState('');

  const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const finalD2Recipient = d2CustomRecipient || d2Recipient;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Direction 1: Cosmos → Avalanche */}
      <ActionPanel
        title="Direction 1: Cosmos → Avalanche"
        description="A Cosmos user deposits uatom to the escrow. The relayer reads the memo to determine which Avalanche user receives the minted ibcATOM."
        color="purple"
        amountLabel="Amount to send"
        amountUnit="uatom (× 10⁶)"
        actionLabel={`Send: ${capitalize(d1Sender)} → ${capitalize(d1Recipient)}`}
        onSubmit={(amount) => sendDeposit({
          sender: d1Sender,
          avaxRecipient: d1Recipient,
          amount,
        })}
        extraFields={
          <>
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-500 mb-1">
                Cosmos sender
              </label>
              <select
                value={d1Sender}
                onChange={(e) => setD1Sender(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 focus:outline-none focus:border-slate-500"
              >
                {COSMOS_USERS.map(u => (
                  <option key={u} value={u}>{capitalize(u)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-500 mb-1">
                Avalanche recipient (mint destination)
              </label>
              <select
                value={d1Recipient}
                onChange={(e) => setD1Recipient(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 focus:outline-none focus:border-slate-500"
              >
                {AVAX_USERS.map(u => (
                  <option key={u} value={u}>{capitalize(u)}</option>
                ))}
              </select>
            </div>
          </>
        }
      />

      {/* Direction 2: Avalanche → Cosmos */}
      <ActionPanel
        title="Direction 2: Avalanche → Cosmos"
        description="An Avalanche user burns ibcATOM. The relayer releases the equivalent uatom from escrow to the chosen Cosmos recipient."
        color="red"
        amountLabel="Amount to burn"
        amountUnit="ibcATOM (× 10⁶)"
        actionLabel={`Burn: ${capitalize(d2Sender)} → ${d2CustomRecipient ? 'custom' : capitalize(d2Recipient)}`}
        onSubmit={(amount) => sendBurn({
          sender: d2Sender,
          cosmosRecipient: finalD2Recipient,
          amount,
        })}
        extraFields={
          <>
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-500 mb-1">
                Avalanche burner
              </label>
              <select
                value={d2Sender}
                onChange={(e) => setD2Sender(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 focus:outline-none focus:border-slate-500"
              >
                {AVAX_USERS.map(u => (
                  <option key={u} value={u}>{capitalize(u)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wide text-slate-500 mb-1">
                Cosmos recipient (uatom destination)
              </label>
              <select
                value={d2Recipient}
                onChange={(e) => {
                  setD2Recipient(e.target.value);
                  setD2CustomRecipient('');
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded px-3 py-2 focus:outline-none focus:border-slate-500"
              >
                {COSMOS_USERS.map(u => (
                  <option key={u} value={u}>{capitalize(u)}</option>
                ))}
              </select>
              <input
                type="text"
                value={d2CustomRecipient}
                onChange={(e) => setD2CustomRecipient(e.target.value)}
                placeholder="Or paste any cosmos1... address"
                className="w-full mt-2 bg-slate-900 border border-slate-700 rounded px-3 py-2 font-mono text-sm focus:outline-none focus:border-slate-500"
              />
            </div>
          </>
        }
      />
    </div>
  );
}

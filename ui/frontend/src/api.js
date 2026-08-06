export async function fetchState() {
  const res = await fetch('/api/state');
  if (!res.ok) throw new Error(`API returned ${res.status}`);
  return await res.json();
}

// Direction 1: Cosmos user deposits, Avalanche user receives via memo
export async function sendDeposit({ sender, avaxRecipient, amount }) {
  const res = await fetch('/api/tx/deposit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender, avaxRecipient, amount: amount.toString() }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || `API returned ${res.status}`);
  }
  return await res.json();
}

// Direction 2: Avalanche user burns, Cosmos recipient receives uatom
export async function sendBurn({ sender, cosmosRecipient, amount }) {
  const res = await fetch('/api/tx/burn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sender, cosmosRecipient, amount: amount.toString() }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || `API returned ${res.status}`);
  }
  return await res.json();
}

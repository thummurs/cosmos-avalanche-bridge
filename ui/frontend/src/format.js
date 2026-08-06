// Format a raw amount ("500000000") as human-readable ("500")
export function formatAmount(raw, decimals = 6) {
  if (raw === null || raw === undefined) return '—';
  try {
    const bigRaw = BigInt(raw);
    const divisor = BigInt(10) ** BigInt(decimals);
    const whole = bigRaw / divisor;
    const fractional = bigRaw % divisor;
    if (fractional === 0n) return whole.toString();
    const fracStr = fractional.toString().padStart(decimals, '0').replace(/0+$/, '');
    return `${whole}.${fracStr}`;
  } catch {
    return '—';
  }
}

export function shortAddress(addr) {
  if (!addr) return '—';
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 8)}…${addr.slice(-6)}`;
}

export function formatNumber(n) {
  if (n === null || n === undefined) return '—';
  return Number(n).toLocaleString();
}

// Snowtrace URL helpers
export function snowtraceAddressUrl(address) {
  return `https://testnet.snowtrace.io/address/${address}`;
}

export function snowtraceTokenUrl(tokenAddress) {
  return `https://testnet.snowtrace.io/token/${tokenAddress}`;
}

export function snowtraceTxUrl(txHash) {
  return `https://testnet.snowtrace.io/tx/${txHash}`;
}

// Format AVAX gas balance (18 decimals) as a short string
export function formatAvaxGas(wei) {
  if (wei === null || wei === undefined) return '—';
  try {
    const big = BigInt(wei);
    const eth = Number(big) / 1e18;
    if (eth < 0.0001) return '< 0.0001';
    return eth.toFixed(4);
  } catch {
    return '—';
  }
}

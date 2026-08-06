import React from 'react';
import { formatAmount } from '../format';

export default function InvariantPanel({ invariant }) {
  const holds = invariant.holds;
  const escrow = invariant.escrow;
  const supply = invariant.supply;

  const drift = escrow && supply
    ? BigInt(escrow) - BigInt(supply)
    : null;

  return (
    <div
      className={`p-6 rounded-xl border-2 transition-all ${
        holds
          ? 'bg-green-950/40 border-green-700 glow-green'
          : 'bg-red-950/40 border-red-700 glow-red'
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm uppercase tracking-wide text-slate-400 mb-1">
            Bridge Invariant
          </div>
          <div className="text-3xl font-bold flex items-center gap-3">
            {holds ? (
              <>
                <span className="text-green-400">✓</span>
                <span>Solvent</span>
              </>
            ) : (
              <>
                <span className="text-red-400">✗</span>
                <span>Drift detected</span>
              </>
            )}
          </div>
          <div className="text-sm text-slate-400 mt-2">
            Escrow uatom = ibcATOM supply
          </div>
        </div>
        <div className="text-right">
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <div className="text-slate-400">Escrow:</div>
            <div className="font-mono text-right">
              {formatAmount(escrow)} uatom
            </div>
            <div className="text-slate-400">Supply:</div>
            <div className="font-mono text-right">
              {formatAmount(supply)} ibcATOM
            </div>
            {!holds && drift !== null && (
              <>
                <div className="text-red-400">Drift:</div>
                <div className="font-mono text-right text-red-400">
                  {drift > 0n ? '+' : ''}{formatAmount(drift.toString())}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

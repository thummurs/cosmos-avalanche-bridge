import React from 'react';
import ChainPanel from './ChainPanel.jsx';
import InvariantPanel from './InvariantPanel.jsx';
import ActionsSection from './ActionsSection.jsx';

export default function Dashboard({ state }) {
  return (
    <div className="space-y-6">
      <InvariantPanel invariant={state.invariant} />
      <ActionsSection state={state} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChainPanel title="Cosmos (mychain)" color="purple" chain={state.cosmos} />
        <ChainPanel title="Avalanche (Fuji)" color="red" chain={state.fuji} />
      </div>
    </div>
  );
}

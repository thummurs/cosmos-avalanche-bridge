import React from 'react';

export default function Header({ lastUpdated, error }) {
  return (
    <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            IBC v2 Bridge Dashboard
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Cosmos ↔ Avalanche · Live state
          </p>
        </div>
        <div className="text-right text-xs">
          {error ? (
            <span className="text-red-400">● Disconnected</span>
          ) : (
            <>
              <span className="text-green-400">● Connected</span>
              {lastUpdated && (
                <div className="text-slate-500 mt-0.5">
                  Updated {lastUpdated.toLocaleTimeString()}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  );
}

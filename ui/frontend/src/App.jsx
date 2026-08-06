import React, { useEffect, useState } from 'react';
import { fetchState } from './api';
import Dashboard from './components/Dashboard.jsx';
import Header from './components/Header.jsx';

export default function App() {
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const data = await fetchState();
        if (!cancelled) {
          setState(data);
          setError(null);
          setLastUpdated(new Date());
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message);
        }
      }
    }

    // Initial fetch
    poll();

    // Poll every 3 seconds
    const interval = setInterval(poll, 3000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <Header lastUpdated={lastUpdated} error={error} />
      <main className="max-w-7xl mx-auto p-6">
        {state ? (
          <Dashboard state={state} />
        ) : error ? (
          <div className="text-red-400 p-8 bg-red-950/30 rounded-lg border border-red-800">
            <div className="font-bold mb-2">Backend unavailable</div>
            <div className="text-sm">{error}</div>
            <div className="text-sm mt-2 text-slate-400">
              Make sure the backend is running on port 4000.
            </div>
          </div>
        ) : (
          <div className="text-slate-400 p-8">Loading bridge state...</div>
        )}
      </main>
    </div>
  );
}

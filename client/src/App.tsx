import { useEffect, useState } from 'react';
import type { HealthResponse } from '../../server/src/types';

type Status = 'checking' | 'ok' | 'down';

// Phase 1 placeholder: proves the client can reach the API (via the Vite proxy in dev).
export function App() {
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => (res.ok ? (res.json() as Promise<HealthResponse>) : Promise.reject()))
      .then((body) => setStatus(body.ok ? 'ok' : 'down'))
      .catch(() => setStatus('down'));
  }, []);

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem' }}>
      <h1>Ajaia Docs</h1>
      <p>API status: {status}</p>
    </main>
  );
}

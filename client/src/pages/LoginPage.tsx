import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { errorMessage } from '../api';
import { useAuth } from '../auth/AuthContext';
import { Loading } from '../components/States';
import { SEED_USERS } from '../shared';

/** Only follow same-app paths ("/doc/x"), never "//evil.com" or full URLs. */
function safeFrom(state: unknown): string {
  const from = typeof state === 'object' && state !== null && 'from' in state ? state.from : null;
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/';
}

export function LoginPage() {
  const { state, login } = useAuth();
  const location = useLocation();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'loading') return <Loading label="Loading…" fullPage />;
  // Once login succeeds the state flips and this renders the redirect.
  if (state.status === 'authenticated') return <Navigate to={safeFrom(location.state)} replace />;

  async function pick(email: string) {
    setPending(email);
    setError(null);
    try {
      await login(email);
    } catch (err) {
      setError(errorMessage(err));
      setPending(null);
    }
  }

  return (
    <main className="login">
      <h1>Ajaia Docs</h1>
      <p className="muted">
        Choose a demo user to sign in. There are no passwords: this is mock auth for the take-home.
      </p>
      <ul className="login-users">
        {SEED_USERS.map((u) => (
          <li key={u.email}>
            <button
              type="button"
              className="login-user"
              onClick={() => void pick(u.email)}
              disabled={pending !== null}
              aria-busy={pending === u.email}
            >
              <span className="login-name">{u.name}</span>
              <span className="muted">{pending === u.email ? 'Signing in…' : u.email}</span>
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}

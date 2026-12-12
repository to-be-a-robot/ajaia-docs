import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Loading } from '../components/States';
import { useAuth } from './AuthContext';

/** Gate for signed-in routes. The only place that redirects to /login. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') return <Loading label="Loading…" fullPage />;
  if (state.status === 'anonymous') {
    const from = state.afterLogout ? undefined : location.pathname + location.search;
    return <Navigate to="/login" replace state={from ? { from } : null} />;
  }
  return <>{children}</>;
}

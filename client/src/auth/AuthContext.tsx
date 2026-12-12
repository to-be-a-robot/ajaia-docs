import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from '../api';
import type { UserDto, UserResponse } from '../shared';

type AuthState =
  | { status: 'loading'; user: null }
  | { status: 'authenticated'; user: UserDto }
  /** afterLogout: the user chose to leave, so don't remember the page they were on. */
  | { status: 'anonymous'; user: null; afterLogout: boolean };

interface AuthValue {
  state: AuthState;
  login: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

const anonymous = (afterLogout = false): AuthState => ({ status: 'anonymous', user: null, afterLogout });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  // Redirect-loop safety: a 401 from a normal call only flips state to anonymous. It never
  // navigates. RequireAuth does the redirect, /login isn't behind RequireAuth, and the calls
  // /login makes (/auth/me, /auth/login) pass expect401, so they can't fire this handler.
  useEffect(() => {
    setUnauthorizedHandler(() => setState(anonymous()));
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api
      .get<UserResponse>('/auth/me', { expect401: true })
      .then(({ user }) => !cancelled && setState({ status: 'authenticated', user }))
      .catch(() => !cancelled && setState(anonymous()));
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string) => {
    const { user } = await api.post<UserResponse>('/auth/login', { email }, { expect401: true });
    setState({ status: 'authenticated', user });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post<void>('/auth/logout', undefined, { expect401: true });
    } finally {
      setState(anonymous(true));
    }
  }, []);

  const value = useMemo(() => ({ state, login, logout }), [state, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

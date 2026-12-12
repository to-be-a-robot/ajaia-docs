import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import type { ShareDto, ShareResponse, ShareRole, SharesResponse } from '../shared';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; shares: ShareDto[] };

/** The doc's share list (owner only). Actions reject with ApiError so callers can show inline errors. */
export function useShares(docId: string, enabled: boolean) {
  const [state, setState] = useState<State>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const path = `/documents/${encodeURIComponent(docId)}/shares`;

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState({ status: 'loading' });
    api
      .get<SharesResponse>(path)
      .then(({ shares }) => !cancelled && setState({ status: 'ready', shares }))
      .catch((err: unknown) => !cancelled && setState({ status: 'error', message: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [path, enabled, attempt]);

  const update = (fn: (shares: ShareDto[]) => ShareDto[]) =>
    setState((s) => (s.status === 'ready' ? { status: 'ready', shares: fn(s.shares) } : s));

  /** Add or change a share (the API upserts by email). */
  const upsert = useCallback(
    async (email: string, role: ShareRole) => {
      const { share } = await api.post<ShareResponse>(path, { email, role });
      update((shares) =>
        shares.some((s) => s.user.id === share.user.id)
          ? shares.map((s) => (s.user.id === share.user.id ? share : s))
          : [...shares, share],
      );
    },
    [path],
  );

  const remove = useCallback(
    async (userId: string) => {
      await api.delete(`${path}/${encodeURIComponent(userId)}`);
      update((shares) => shares.filter((s) => s.user.id !== userId));
    },
    [path],
  );

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const count = state.status === 'ready' ? state.shares.length : 0;

  return { state, count, upsert, remove, reload };
}

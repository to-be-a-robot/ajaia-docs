import { useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import type { UserDto, UsersResponse } from '../shared';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; users: UserDto[] };

/** All users, for the share picker. Loads once `enabled` turns true (the dialog first opens). */
export function useUsers(enabled: boolean): State {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled || loaded) return;
    let cancelled = false;
    api
      .get<UsersResponse>('/users')
      .then(({ users }) => {
        if (cancelled) return;
        setState({ status: 'ready', users });
        setLoaded(true);
      })
      .catch((err: unknown) => !cancelled && setState({ status: 'error', message: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [enabled, loaded]);

  return state;
}

import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, errorMessage } from '../api';
import type { DocumentDto, DocumentResponse } from '../shared';

type State =
  | { status: 'loading' }
  | { status: 'notFound' }
  | { status: 'error'; message: string }
  /** loadId changes on every successful load, so the editor can be remounted after a Reload. */
  | { status: 'ready'; doc: DocumentDto; loadId: number };

export function useDocument(id: string) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    api
      .get<DocumentResponse>(`/documents/${encodeURIComponent(id)}`)
      .then(({ document }) => !cancelled && setState({ status: 'ready', doc: document, loadId: attempt }))
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) setState({ status: 'notFound' });
        else setState({ status: 'error', message: errorMessage(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { state, reload };
}

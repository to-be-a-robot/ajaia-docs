import { useCallback, useRef, useState } from 'react';
import { api } from '../api';
import { DEFAULT_DOCUMENT_TITLE, type DocumentResponse } from '../shared';

/**
 * The document's title, shared by the title input (user renames) and autosave (auto-title).
 * Title-only PATCHes carry no version and are last-write-wins; nothing here touches the version.
 */
export function useDocTitle(docId: string, initialTitle: string) {
  const [title, setTitleState] = useState(initialTitle);
  // Read synchronously by autosave when it builds a request.
  const titleRef = useRef(initialTitle);

  const set = useCallback((t: string) => {
    titleRef.current = t;
    setTitleState(t);
  }, []);

  const patchTitle = useCallback(
    (t: string) => api.patch<DocumentResponse>(`/documents/${encodeURIComponent(docId)}`, { title: t }),
    [docId],
  );

  /** A user rename. Clearing it goes back to the default title, so auto-titling can resume. */
  const rename = useCallback(
    async (input: string) => {
      const next = input.trim() || DEFAULT_DOCUMENT_TITLE;
      if (next === titleRef.current) return;
      const previous = titleRef.current;
      set(next); // optimistic: stops auto-titling before the request even leaves
      try {
        const { document } = await patchTitle(next);
        if (titleRef.current === next) set(document.title);
      } catch (err) {
        if (titleRef.current === next) set(previous);
        throw err;
      }
    },
    [patchTitle, set],
  );

  /** Autosave sent an auto-title with the content, and the server saved it. */
  const applyAutoTitle = useCallback(
    (serverTitle: string) => {
      if (titleRef.current === DEFAULT_DOCUMENT_TITLE) {
        set(serverTitle);
      } else if (serverTitle !== titleRef.current) {
        // The user renamed while that save was in flight, and the auto-title may have landed
        // after their rename. Re-send theirs so it wins (title-only is last-write-wins).
        void patchTitle(titleRef.current).catch(() => undefined);
      }
    },
    [patchTitle, set],
  );

  const getTitle = useCallback(() => titleRef.current, []);

  return { title, getTitle, rename, applyAutoTitle };
}

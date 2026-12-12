import type { Editor } from '@tiptap/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../api';
import { AutosaveController, type AutosaveState, type SaveOutcome } from '../lib/autosaveController';
import { deriveTitle } from '../lib/deriveTitle';
import { DEFAULT_DOCUMENT_TITLE, type DocumentResponse } from '../shared';

const BLOCKING_STATUSES = new Set([400, 403, 413]);

interface SaveResult {
  outcome: SaveOutcome;
  /** The title the server now has, when the save succeeded. */
  title?: string;
}

/** Maps the API's answer to what the controller understands. */
async function saveContent(docId: string, html: string, version: number, title: string | null): Promise<SaveResult> {
  try {
    // With or without a title, a content PATCH is version-checked (all-or-nothing on the server).
    const body = title === null ? { contentHtml: html, version } : { contentHtml: html, version, title };
    const { document } = await api.patch<DocumentResponse>(`/documents/${encodeURIComponent(docId)}`, body);
    return { outcome: { kind: 'saved', version: document.version }, title: document.title };
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.code === 'VERSION_CONFLICT') return { outcome: { kind: 'conflict' } };
      // The doc was deleted or my share was revoked (no access is always a 404).
      if (err.status === 404) {
        return {
          outcome: { kind: 'blocked', reason: 'noAccess', message: 'You no longer have access to this document.' },
        };
      }
      if (BLOCKING_STATUSES.has(err.status)) return { outcome: { kind: 'blocked', message: err.message } };
      // 401: api.ts already sent the user to /login; stop quietly.
      if (err.status === 401) return { outcome: { kind: 'blocked', message: 'Your session ended. Log in again.' } };
    }
    return { outcome: { kind: 'retry' } }; // network errors and 5xx
  }
}

interface Options {
  editor: Editor | null;
  docId: string;
  initialVersion: number;
  enabled: boolean;
  /** Current title, read at save time. */
  getTitle: () => string;
  /** Called when a save carried an auto-title and the server stored it. */
  onAutoTitle: (title: string) => void;
}

/** Thin React wrapper: wires editor events and beforeunload to an AutosaveController. */
export interface AutosaveHandle extends AutosaveState {
  pause: () => void;
  resume: () => void;
}

export function useAutosave({ editor, docId, initialVersion, enabled, getTitle, onAutoTitle }: Options): AutosaveHandle {
  const [state, setState] = useState<AutosaveState>({
    status: 'saved',
    version: initialVersion,
    message: null,
    reason: null,
  });
  const controllerRef = useRef<AutosaveController | null>(null);
  // Latest callbacks without re-creating the controller when they change.
  const titleCallbacks = useRef({ getTitle, onAutoTitle });
  titleCallbacks.current = { getTitle, onAutoTitle };

  useEffect(() => {
    if (!editor || !enabled) return;
    const controller = new AutosaveController({
      initialVersion,
      // Compare against the editor's own serialization ('' from the server becomes '<p></p>').
      initialHtml: editor.getHTML(),
      getHtml: () => editor.getHTML(),
      save: async (html, version) => {
        // Auto-title only while the doc still has the default title.
        const autoTitle =
          titleCallbacks.current.getTitle() === DEFAULT_DOCUMENT_TITLE ? deriveTitle(html) : null;
        const { outcome, title } = await saveContent(docId, html, version, autoTitle);
        if (outcome.kind === 'saved' && autoTitle !== null && title !== undefined) {
          titleCallbacks.current.onAutoTitle(title);
        }
        return outcome;
      },
      onStateChange: setState,
    });
    controllerRef.current = controller;
    const onUpdate = () => controller.notifyChange();
    const onBlur = () => void controller.flush();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (controller.hasUnsavedChanges()) e.preventDefault();
    };

    editor.on('update', onUpdate);
    editor.on('blur', onBlur);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      editor.off('update', onUpdate);
      editor.off('blur', onBlur);
      window.removeEventListener('beforeunload', onBeforeUnload);
      void controller.flush(); // leaving the page in-app: save what's pending (no-op while paused)
      controller.dispose();
      if (controllerRef.current === controller) controllerRef.current = null;
    };
  }, [editor, docId, initialVersion, enabled]);

  /** Stop autosave without saving what's pending (before deleting the doc). */
  const pause = useCallback(() => controllerRef.current?.pause(), []);
  /** Undo pause() (the delete failed). Same controller, so the version stays current. */
  const resume = useCallback(() => controllerRef.current?.resume(), []);

  return { ...state, pause, resume };
}

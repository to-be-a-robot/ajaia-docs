import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import type { BlockedReason } from '../../lib/autosaveController';

interface Props {
  kind: 'conflict' | 'blocked';
  /** Server message when blocked. */
  message: string | null;
  reason: BlockedReason | null;
  getText: () => string;
  onReload: () => void;
}

type CopyFeedback = 'idle' | 'copied' | 'failed';
const FEEDBACK_MS = 2000;

/** Shown when autosave has stopped for good (409 conflict, or 400/403/404). The editor is read-only. */
export function SaveStoppedBanner({ kind, message, reason, getText, onReload }: Props) {
  const [feedback, setFeedback] = useState<CopyFeedback>('idle');
  // Persists after the "Copied!" label fades: once copied, Reload doesn't need to ask.
  const [hasCopied, setHasCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function flash(next: CopyFeedback) {
    setFeedback(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback('idle'), FEEDBACK_MS);
  }

  async function copyMyVersion() {
    try {
      await navigator.clipboard.writeText(getText());
      setHasCopied(true);
      flash('copied');
    } catch {
      flash('failed');
    }
  }

  function reload() {
    if (!hasCopied && !window.confirm('Discard your unsaved changes?')) return;
    onReload();
  }

  const noAccess = kind === 'blocked' && reason === 'noAccess';
  const headline =
    kind === 'conflict'
      ? 'This document was changed elsewhere.'
      : noAccess
        ? (message ?? 'You no longer have access to this document.')
        : `Couldn't save: ${message ?? 'unknown error'}.`;
  const copyLabel =
    feedback === 'copied' ? 'Copied!' : feedback === 'failed' ? "Couldn't copy. Select the text instead." : 'Copy my version';

  return (
    <div className="banner banner-warning" role="alert">
      <p>
        <strong>{headline}</strong> Your latest changes weren't saved.
      </p>
      <div className="banner-actions">
        <button type="button" className="btn" onClick={() => void copyMyVersion()} aria-live="polite">
          {copyLabel}
        </button>
        {noAccess ? (
          // Reloading would only show the 404 page.
          <Link to="/" className="btn btn-primary">
            Go to your documents
          </Link>
        ) : (
          <button type="button" className="btn btn-primary" onClick={reload}>
            Reload
          </button>
        )}
      </div>
    </div>
  );
}

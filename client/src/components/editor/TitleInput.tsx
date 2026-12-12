import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { errorMessage } from '../../api';
import { DEFAULT_DOCUMENT_TITLE } from '../../shared';

interface Props {
  title: string;
  /** Saves the rename (title-only PATCH). Rejects on failure. */
  onRename: (input: string) => Promise<void>;
  /** Viewer: render as plain text. */
  readOnly: boolean;
  /** Saving stopped (conflict/blocked): same input, but it can't be edited. */
  locked?: boolean;
}

// The default title shows as placeholder text, so the input looks empty and inviting.
const display = (title: string) => (title === DEFAULT_DOCUMENT_TITLE ? '' : title);

export function TitleInput({ title, onRename, readOnly, locked = false }: Props) {
  const [draft, setDraft] = useState(display(title));
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const skipNextBlur = useRef(false);
  // What the input held when focused. Blurring without changing it saves nothing (so focusing an
  // empty title, while an auto-title lands meanwhile, doesn't reset it to the default).
  const draftAtFocus = useRef('');

  // Pick up auto-titles and saved renames, but never overwrite what the user is typing.
  useEffect(() => {
    if (!editing) setDraft(display(title));
  }, [title, editing]);

  if (readOnly) return <h1 className="doc-title-text">{title}</h1>;

  async function commit(value: string) {
    try {
      await onRename(value);
      setError(null);
    } catch (err) {
      setError(`Couldn't rename: ${errorMessage(err)}`);
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur(); // blur commits
    } else if (e.key === 'Escape') {
      skipNextBlur.current = true;
      setDraft(display(title));
      e.currentTarget.blur();
    }
  }

  return (
    <div className="doc-title-wrap">
      <input
        className="doc-title-input"
        aria-label="Document title"
        placeholder={DEFAULT_DOCUMENT_TITLE}
        value={draft}
        maxLength={200}
        readOnly={locked}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={() => {
          draftAtFocus.current = draft;
          setEditing(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => {
          setEditing(false);
          if (skipNextBlur.current) {
            skipNextBlur.current = false;
            return;
          }
          if (!locked && draft !== draftAtFocus.current) void commit(draft);
        }}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

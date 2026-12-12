import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, errorMessage } from '../../api';
import { useShares } from '../../hooks/useShares';
import type { AutosaveStatus } from '../../lib/autosaveController';
import type { DocumentDto } from '../../shared';
import { ShareDialog } from '../share/ShareDialog';
import { SaveStatus } from './SaveStatus';
import { TitleInput } from './TitleInput';

interface Props {
  doc: DocumentDto;
  title: string;
  onRename: (input: string) => Promise<void>;
  /** Viewer or saving stopped. */
  locked: boolean;
  saveStatus: AutosaveStatus | null;
  /** Stop autosave before deleting (so nothing is saved to a deleted doc); resume if it fails. */
  pauseAutosave: () => void;
  resumeAutosave: () => void;
}

/** Title row: title on the left; save status and the owner's Share / Delete on the right. */
export function DocHeader({ doc, title, onRename, locked, saveStatus, pauseAutosave, resumeAutosave }: Props) {
  const isOwner = doc.role === 'owner';
  const shares = useShares(doc.id, isOwner);
  const [shareOpen, setShareOpen] = useState(false);
  const shareButton = useRef<HTMLButtonElement>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const navigate = useNavigate();

  async function deleteDocument() {
    if (!window.confirm(`Delete "${title}"? This can't be undone.`)) return;
    setDeleting(true);
    setDeleteError(null);
    pauseAutosave();
    try {
      await api.delete(`/documents/${encodeURIComponent(doc.id)}`);
      navigate('/', { replace: true });
    } catch (err) {
      resumeAutosave();
      setDeleteError(`Couldn't delete: ${errorMessage(err)}`);
      setDeleting(false);
    }
  }

  return (
    <header className="doc-header">
      <TitleInput title={title} onRename={onRename} locked={locked} />
      <div className="doc-header-side">
        {saveStatus && <SaveStatus status={saveStatus} />}
        {isOwner && (
          <>
            {shares.count > 0 && <span className="muted share-hint">Shared with {shares.count}</span>}
            <button
              ref={shareButton}
              type="button"
              className="btn btn-primary"
              aria-haspopup="dialog"
              onClick={() => setShareOpen(true)}
            >
              Share
            </button>
            <button type="button" className="btn-danger-text" onClick={() => void deleteDocument()} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete document'}
            </button>
            <ShareDialog
              open={shareOpen}
              onClose={() => setShareOpen(false)}
              owner={doc.owner}
              shares={shares}
              returnFocusTo={shareButton}
            />
          </>
        )}
      </div>
      {deleteError && (
        <p className="form-error doc-header-error" role="alert">
          {deleteError}
        </p>
      )}
    </header>
  );
}

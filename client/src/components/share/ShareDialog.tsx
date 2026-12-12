import { type RefObject, useEffect, useRef } from 'react';
import { useAuth } from '../../auth/AuthContext';
import type { useShares } from '../../hooks/useShares';
import { useUsers } from '../../hooks/useUsers';
import type { UserDto } from '../../shared';
import { ErrorState, Loading } from '../States';
import { AccessList } from './AccessList';
import { ShareForm } from './ShareForm';

interface Props {
  open: boolean;
  onClose: () => void;
  owner: UserDto;
  shares: ReturnType<typeof useShares>;
  /** Focus goes back here on close. */
  returnFocusTo: RefObject<HTMLButtonElement | null>;
}

/**
 * Native <dialog> + showModal(): the browser makes the page behind it inert (focus trap) and
 * Esc fires `cancel` then `close`. On close, focus returns to the Share button.
 */
export function ShareDialog({ open, onClose, owner, shares, returnFocusTo }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const me = useAuth().state.user;
  const users = useUsers(open);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleClose() {
    onClose();
    returnFocusTo.current?.focus();
  }

  const s = shares.state;
  const sharedIds = new Set(s.status === 'ready' ? s.shares.map((x) => x.user.id) : []);
  const candidates =
    users.status === 'ready' ? users.users.filter((u) => u.id !== me?.id && u.id !== owner.id && !sharedIds.has(u.id)) : [];

  return (
    <dialog ref={ref} className="share-dialog" aria-labelledby="share-dialog-title" onClose={handleClose}>
      <div className="share-dialog-header">
        <h2 id="share-dialog-title">Share document</h2>
        <button type="button" className="btn btn-ghost" aria-label="Close" onClick={() => ref.current?.close()}>
          ✕
        </button>
      </div>

      {open && (s.status === 'loading' || s.status === 'idle' || users.status === 'loading') && <Loading label="Loading…" />}
      {s.status === 'error' && <ErrorState title="Couldn't load sharing" message={s.message} onRetry={shares.reload} />}
      {users.status === 'error' && <ErrorState title="Couldn't load people" message={users.message} />}

      {s.status === 'ready' && users.status === 'ready' && (
        <>
          <ShareForm candidates={candidates} onShare={shares.upsert} />
          <h3 className="access-heading">People with access</h3>
          <AccessList owner={owner} shares={s.shares} onChangeRole={shares.upsert} onRemove={shares.remove} />
        </>
      )}
    </dialog>
  );
}

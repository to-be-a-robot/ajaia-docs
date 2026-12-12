import { type FormEvent, useState } from 'react';
import { errorMessage } from '../../api';
import type { ShareRole, UserDto } from '../../shared';

interface Props {
  /** People who don't have access yet (not me, not already shared). */
  candidates: UserDto[];
  onShare: (email: string, role: ShareRole) => Promise<void>;
}

export function ShareForm({ candidates, onShare }: Props) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<ShareRole>('editor');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fall back to the first candidate if the selected person just got access (or nothing was picked).
  const selected = candidates.some((u) => u.email === email) ? email : (candidates[0]?.email ?? '');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setPending(true);
    setError(null);
    try {
      await onShare(selected, role);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  if (candidates.length === 0) {
    return <p className="muted share-empty">Everyone already has access to this document.</p>;
  }

  return (
    <form className="share-form" onSubmit={(e) => void submit(e)}>
      <label className="sr-only" htmlFor="share-user">
        Person
      </label>
      <select id="share-user" value={selected} onChange={(e) => setEmail(e.target.value)} disabled={pending} autoFocus>
        {candidates.map((u) => (
          <option key={u.id} value={u.email}>
            {u.name} ({u.email})
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="share-role">
        Role
      </label>
      <select id="share-role" value={role} onChange={(e) => setRole(e.target.value as ShareRole)} disabled={pending}>
        <option value="editor">Editor</option>
        <option value="viewer">Viewer</option>
      </select>
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Sharing…' : 'Share'}
      </button>
      {error && (
        <p className="form-error share-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

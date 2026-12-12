import { useState } from 'react';
import { errorMessage } from '../../api';
import type { ShareDto, ShareRole, UserDto } from '../../shared';

interface Props {
  owner: UserDto;
  shares: ShareDto[];
  onChangeRole: (email: string, role: ShareRole) => Promise<void>;
  onRemove: (userId: string) => Promise<void>;
}

export function AccessList({ owner, shares, onChangeRole, onRemove }: Props) {
  return (
    <ul className="access-list" aria-label="People with access">
      <li className="access-row">
        <Person user={owner} />
        <span className="access-owner">Owner</span>
      </li>
      {shares.map((s) => (
        <ShareRow key={s.user.id} share={s} onChangeRole={onChangeRole} onRemove={onRemove} />
      ))}
    </ul>
  );
}

function Person({ user }: { user: UserDto }) {
  return (
    <span className="access-person">
      <span className="access-name">{user.name}</span>
      <span className="muted">{user.email}</span>
    </span>
  );
}

function ShareRow({ share, onChangeRole, onRemove }: { share: ShareDto } & Omit<Props, 'owner' | 'shares'>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The select shows share.role from the server, so a failed change reverts by itself.
  async function run(action: () => Promise<void>) {
    setPending(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false); // after a remove the row is already gone; harmless
    }
  }

  return (
    <li className="access-row">
      <Person user={share.user} />
      <span className="access-controls">
        <select
          aria-label={`Role for ${share.user.name}`}
          value={share.role}
          disabled={pending}
          onChange={(e) => void run(() => onChangeRole(share.user.email, e.target.value as ShareRole))}
        >
          <option value="editor">Editor</option>
          <option value="viewer">Viewer</option>
        </select>
        <button
          type="button"
          className="btn btn-ghost"
          aria-label={`Remove ${share.user.name}`}
          disabled={pending}
          onClick={() => void run(() => onRemove(share.user.id))}
        >
          Remove
        </button>
      </span>
      {error && (
        <p className="form-error access-error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

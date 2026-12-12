import type { AutosaveStatus } from '../../lib/autosaveController';

const LABELS: Record<AutosaveStatus, string | null> = {
  saved: 'Saved',
  dirty: 'Saving…',
  saving: 'Saving…',
  error: "Couldn't save, retrying",
  conflict: null, // the banner explains it
  blocked: null,
};

export function SaveStatus({ status }: { status: AutosaveStatus }) {
  const label = LABELS[status];
  return (
    <span className={`save-status save-status-${status}`} role="status" aria-live="polite">
      {label}
    </span>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api, errorMessage } from '../api';
import { DocSection } from '../components/DocSection';
import { ErrorState, Loading } from '../components/States';
import { useDocuments } from '../hooks/useDocuments';
import type { DocumentResponse } from '../shared';

export function DocListPage() {
  const { state, reload } = useDocuments();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  async function createDocument() {
    setCreating(true);
    setCreateError(null);
    try {
      const { document } = await api.post<DocumentResponse>('/documents', {});
      navigate(`/doc/${document.id}`);
    } catch (err) {
      setCreateError(errorMessage(err));
      setCreating(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <h1>Documents</h1>
        <button type="button" className="btn btn-primary" onClick={() => void createDocument()} disabled={creating}>
          {creating ? 'Creating…' : 'New document'}
        </button>
      </div>
      {createError && (
        <p className="form-error" role="alert">
          Couldn't create a document: {createError}
        </p>
      )}

      {state.status === 'loading' && <Loading label="Loading documents…" />}
      {state.status === 'error' && (
        <ErrorState title="Couldn't load your documents" message={state.message} onRetry={reload} />
      )}
      {state.status === 'ready' && (
        <>
          <DocSection
            title="My documents"
            docs={state.data.owned}
            emptyMessage='You have no documents yet. Click "New document" to start one.'
          />
          <DocSection
            title="Shared with me"
            docs={state.data.shared}
            shared
            emptyMessage="Nothing has been shared with you yet."
          />
        </>
      )}
    </>
  );
}

import { useParams } from 'react-router';
import { DocEditor } from '../components/editor/DocEditor';
import { ErrorState, Loading } from '../components/States';
import { useDocument } from '../hooks/useDocument';
import { NotFoundMessage } from './NotFoundPage';

export function DocPage() {
  const { id = '' } = useParams();
  const { state, reload } = useDocument(id);

  switch (state.status) {
    case 'loading':
      return <Loading label="Loading document…" />;
    case 'notFound':
      return (
        <NotFoundMessage
          title="Document not found"
          message="It may have been deleted, or it hasn't been shared with you."
        />
      );
    case 'error':
      return <ErrorState title="Couldn't load this document" message={state.message} onRetry={reload} />;
    case 'ready':
      return <DocEditor key={`${state.doc.id}:${state.loadId}`} doc={state.doc} onReload={reload} />;
  }
}

import { Link, useParams } from 'react-router';

// Phase 3 placeholder. Phase 4 replaces this with the TipTap editor.
export function DocPage() {
  const { id } = useParams();
  return (
    <div className="placeholder">
      <Link to="/">← All documents</Link>
      <h1>Editor coming in Phase 4</h1>
      <p className="muted">Document {id}</p>
    </div>
  );
}

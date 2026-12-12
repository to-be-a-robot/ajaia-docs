import { Link } from 'react-router';
import { relativeTime } from '../lib/relativeTime';
import type { DocumentSummary } from '../shared';

const ROLE_LABEL = { owner: 'Owner', editor: 'Editor', viewer: 'Viewer' } as const;

export function DocRow({ doc, shared }: { doc: DocumentSummary; shared: boolean }) {
  return (
    <li>
      <Link to={`/doc/${doc.id}`} className="doc-row">
        <span className="doc-title">{doc.title}</span>
        <span className="doc-meta">
          {shared && <span>{doc.owner.name} · </span>}
          <time dateTime={doc.updatedAt} title={new Date(doc.updatedAt).toLocaleString()}>
            Edited {relativeTime(doc.updatedAt)}
          </time>
        </span>
        {shared && <span className={`badge badge-${doc.role}`}>{ROLE_LABEL[doc.role]}</span>}
      </Link>
    </li>
  );
}

import type { DocumentSummary } from '../shared';
import { DocRow } from './DocRow';

interface DocSectionProps {
  title: string;
  docs: DocumentSummary[];
  shared?: boolean;
  emptyMessage: string;
}

export function DocSection({ title, docs, shared = false, emptyMessage }: DocSectionProps) {
  const headingId = `section-${title.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <section className="doc-section" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      {docs.length === 0 ? (
        <p className="empty">{emptyMessage}</p>
      ) : (
        <ul className="doc-list">
          {docs.map((doc) => (
            <DocRow key={doc.id} doc={doc} shared={shared} />
          ))}
        </ul>
      )}
    </section>
  );
}

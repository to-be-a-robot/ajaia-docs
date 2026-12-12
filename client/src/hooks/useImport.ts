import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { api, errorMessage } from '../api';
import {
  type DocumentResponse,
  IMPORT_EXTENSIONS,
  IMPORT_TOO_LARGE_MESSAGE,
  IMPORT_UNSUPPORTED_MESSAGE,
  MAX_IMPORT_BYTES,
} from '../shared';

const ALLOWED: readonly string[] = IMPORT_EXTENSIONS;

/** Upload a .txt/.md/.docx as a new document, then open it. The server re-checks everything. */
export function useImport() {
  const navigate = useNavigate();
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const importFile = useCallback(
    async (file: File) => {
      setError(null);
      const dot = file.name.lastIndexOf('.');
      const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
      // Same checks and messages as the server, so an obvious mistake doesn't cost an upload.
      if (!ALLOWED.includes(ext)) return setError(IMPORT_UNSUPPORTED_MESSAGE);
      if (file.size > MAX_IMPORT_BYTES) return setError(IMPORT_TOO_LARGE_MESSAGE);

      setImporting(true);
      try {
        const form = new FormData();
        form.append('file', file);
        const { document } = await api.upload<DocumentResponse>('/documents/import', form);
        navigate(`/doc/${document.id}`);
      } catch (err) {
        setError(errorMessage(err));
        setImporting(false);
      }
    },
    [navigate],
  );

  return { importing, error, importFile };
}

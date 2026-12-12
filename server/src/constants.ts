// Shared with the client (via client/src/shared.ts). Keep this file free of imports.

/** Title for new documents. While a doc still has exactly this title, the editor auto-titles it. */
export const DEFAULT_DOCUMENT_TITLE = 'Untitled document';

/** File import (POST /api/documents/import). The client checks these too, before uploading. */
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const IMPORT_EXTENSIONS = ['.txt', '.md', '.docx'] as const;
export const IMPORT_TOO_LARGE_MESSAGE = 'That file is too large. The maximum is 2 MB.';
export const IMPORT_UNSUPPORTED_MESSAGE = 'That file type isn’t supported. Import a .txt, .md or .docx file.';

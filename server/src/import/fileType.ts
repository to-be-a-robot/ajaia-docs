export type ImportKind = 'txt' | 'md' | 'docx';

// Per-extension MIME allowlist. Browsers often don't know .md (and sometimes .docx) and send
// application/octet-stream or no type at all, so those generic values are accepted for every
// allowed extension. The extension must still match, and a fake .docx fails conversion (422).
const GENERIC_MIME = new Set(['application/octet-stream', '']);
const MIME_BY_KIND: Record<ImportKind, ReadonlySet<string>> = {
  txt: new Set(['text/plain']),
  md: new Set(['text/markdown', 'text/x-markdown', 'text/plain']),
  docx: new Set(['application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
};

function isImportKind(ext: string): ext is ImportKind {
  return ext === 'txt' || ext === 'md' || ext === 'docx';
}

/** The import kind if both the extension and the MIME type are allowed, else null. */
export function detectImportKind(filename: string, mimetype: string): ImportKind | null {
  const dot = filename.lastIndexOf('.');
  const ext = dot >= 0 ? filename.slice(dot + 1).toLowerCase() : '';
  if (!isImportKind(ext)) return null;
  const mime = (mimetype.split(';')[0] ?? '').trim().toLowerCase();
  return MIME_BY_KIND[ext].has(mime) || GENERIC_MIME.has(mime) ? ext : null;
}

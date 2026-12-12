import { DEFAULT_DOCUMENT_TITLE } from '../constants.js';

const MAX_TITLE = 200;

/** "Quarterly Plan.md" → "Quarterly Plan". Trimmed, max 200 chars, blank → the default title. */
export function titleFromFilename(filename: string): string {
  const dot = filename.lastIndexOf('.');
  const base = dot >= 0 ? filename.slice(0, dot) : filename;
  const clean = base.replace(/\s+/g, ' ').trim();
  const cut = Array.from(clean).slice(0, MAX_TITLE).join('').trim();
  return cut || DEFAULT_DOCUMENT_TITLE;
}

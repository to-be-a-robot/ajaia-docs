import mammoth from 'mammoth';
import { marked } from 'marked';
import { HttpError } from '../errors.js';
import { sanitizeContent } from '../sanitize.js';
import type { ImportKind } from './fileType.js';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Plain text: escaped; blank lines separate <p>s, single newlines become <br>. */
export function txtToHtml(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((para) => para.replace(/^\n+|\n+$/g, ''))
    .filter((para) => para.trim() !== '')
    .map((para) => `<p>${para.split('\n').map(escapeHtml).join('<br>')}</p>`)
    .join('');
}

function mdToHtml(text: string): string {
  // marked doesn't sanitize; raw HTML in the markdown goes through sanitizeContent below.
  return marked.parse(text, { async: false, gfm: true });
}

async function docxToHtml(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.convertToHtml({ buffer });
    return result.value;
  } catch {
    throw new HttpError(
      422,
      'IMPORT_FAILED',
      "We couldn't read that .docx file. It may be damaged, or not really a Word document.",
    );
  }
}

const BLOCK = '(?:p|h[1-6]|ul|ol|li|blockquote|pre)';
// Whitespace-only text between two block tags (marked puts "\n" there). Inline spacing is kept.
const BETWEEN_BLOCKS = new RegExp(`(</?${BLOCK}>)\\s+(?=</?${BLOCK}>)`, 'g');

/** Converts an uploaded file to sanitized HTML that matches the editor schema. */
export async function convertToHtml(kind: ImportKind, buffer: Buffer): Promise<string> {
  const text = () => buffer.toString('utf8').replace(/^﻿/, '');
  const raw = kind === 'docx' ? await docxToHtml(buffer) : kind === 'md' ? mdToHtml(text()) : txtToHtml(text());
  return sanitizeContent(raw).replace(BETWEEN_BLOCKS, '$1').trim();
}
